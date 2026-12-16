import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import ForumPostCard from '../components/forum/ForumPostCard';
import NewPostEditor from '../components/forum/NewPostEditor';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConnectionError from '../components/shared/ConnectionError';
import './ForumPage.css';

export default function ForumPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [sort, setSort] = useState('newest');
  const [visibleCount, setVisibleCount] = useState(12);

  const debouncedSearch = useDebounce(search, 250);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
      if (selectedTag) params.set('tag', selectedTag);
      if (sort) params.set('sort', sort);
      const qs = params.toString();
      const data = await api.get(`/api/forum/posts${qs ? `?${qs}` : ''}`);
      setPosts(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedTag, sort]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const allTags = useMemo(() => {
    const counts = new Map();
    for (const p of posts) {
      for (const t of p.tags || []) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([tag]) => tag);
  }, [posts]);

  const visiblePosts = posts.slice(0, visibleCount);
  const hasFilters = Boolean(search.trim() || selectedTag);

  const resetFilters = () => {
    setSearch('');
    setSelectedTag('');
    setSort('newest');
  };

  return (
    <>
      <div className="page-intro">
        <h1>Community Forum</h1>
        <p>Ask questions, share diagnostic results, and discuss hardware issues.</p>
      </div>

      <div className="forum-layout">
        <div className="forum-main">
          <div className="forum-toolbar">
            <input
              type="search"
              className="input forum-search"
              aria-label="Search forum posts"
              placeholder="Search discussions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="select"
              aria-label="Sort posts"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest</option>
              <option value="rating">Top rated</option>
              <option value="discussed">Most discussed</option>
            </select>
          </div>

          {allTags.length > 0 ? (
            <div className="forum-tags" role="group" aria-label="Filter by tag">
              <button
                type="button"
                className={`ftag ${!selectedTag ? 'on' : ''}`}
                onClick={() => setSelectedTag('')}
              >
                All
              </button>
              {allTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`ftag ${selectedTag === t ? 'on' : ''}`}
                  onClick={() => setSelectedTag(selectedTag === t ? '' : t)}
                >
                  #{t}
                </button>
              ))}
            </div>
          ) : null}

          {loading ? (
            <LoadingSpinner text="Loading discussions…" />
          ) : error ? (
            <ConnectionError message={error.message} onRetry={loadPosts} />
          ) : posts.length === 0 ? (
            <div className="card">
              <p className="muted">
                {hasFilters
                  ? 'No discussions match your filters.'
                  : 'No discussions yet. Start the first one!'}
              </p>
              {hasFilters ? (
                <button type="button" className="btn btn-ghost" onClick={resetFilters}>
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="forum-feed">
              <div className="forum-countrow">
                <p className="muted forum-count">
                  Showing {visiblePosts.length} of {posts.length} discussion
                  {posts.length === 1 ? '' : 's'}
                </p>
                {hasFilters ? (
                  <button type="button" className="forum-reset" onClick={resetFilters}>
                    Reset filters
                  </button>
                ) : null}
              </div>

              {visiblePosts.map((post) => (
                <ForumPostCard key={post.id} post={post} />
              ))}

              {visibleCount < posts.length ? (
                <button
                  type="button"
                  className="btn btn-ghost forum-more"
                  onClick={() => setVisibleCount((c) => c + 12)}
                >
                  Show more
                </button>
              ) : null}
            </div>
          )}
        </div>

        <NewPostEditor onPosted={loadPosts} />
      </div>
    </>
  );
}
