import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import MarkdownRenderer from '../components/shared/MarkdownRenderer';
import LoadingSpinner from '../components/shared/LoadingSpinner';
import ConnectionError from '../components/shared/ConnectionError';
import { timeAgo } from '../utils/timeAgo';
import './SolutionsPage.css';

function previewText(md) {
  if (!md) return '';
  const clean = md.replace(/[#*`\n]/g, ' ').replace(/\s+/g, ' ').trim();
  return clean.length > 140 ? `${clean.slice(0, 140)}…` : clean;
}

export default function SolutionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const articleId = searchParams.get('id');

  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState('newest');
  const [copied, setCopied] = useState(false);

  const debouncedSearch = useDebounce(search, 250);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/api/solutions');
      setArticles(Array.isArray(data) ? data : data?.items || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const a of articles) {
      if (a.category) map.set(a.category, (map.get(a.category) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [articles]);

  const tags = useMemo(() => {
    const map = new Map();
    for (const a of articles) {
      for (const t of a.tags || []) {
        map.set(t, (map.get(t) || 0) + 1);
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([t]) => t);
  }, [articles]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = articles.filter((a) => {
      if (category && a.category !== category) return false;
      if (tag && !(a.tags || []).includes(tag)) return false;
      if (q) {
        const hay = `${a.title} ${a.body} ${a.category} ${(a.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === 'title') {
      list = [...list].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt),
      );
    }
    // Always keep pinned articles first
    list = [...list].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
    return list;
  }, [articles, debouncedSearch, category, tag, sort]);

  const selectedArticle = useMemo(
    () => (articleId ? articles.find((a) => a.id === articleId) || null : null),
    [articles, articleId],
  );

  const openArticle = (id) => {
    setCopied(false);
    setSearchParams({ id });
  };

  const closeArticle = () => {
    setSearchParams({});
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('');
    setTag('');
    setSort('newest');
  };

  const hasFilters = Boolean(search.trim() || category || tag);

  return (
    <>
      <div className="page-intro">
        <h1>Knowledge Base</h1>
        <p>Guides and troubleshooting articles for hardware, peripherals, and network issues.</p>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading articles…" />
      ) : error ? (
        <ConnectionError message={error.message} onRetry={loadArticles} />
      ) : articleId ? (
        selectedArticle ? (
          <article className="card kb-article">
            <div className="kb-art-head">
              <button type="button" className="btn btn-ghost kb-back" onClick={closeArticle}>
                ← All articles
              </button>
              <button
                type="button"
                className={`kb-copy ${copied ? 'ok' : ''}`}
                onClick={copyLink}
              >
                {copied ? '✓ Link copied' : 'Copy link'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge">{selectedArticle.category}</span>
              {selectedArticle.isPinned ? <span className="badge badge-warn">Pinned</span> : null}
            </div>
            <h1>{selectedArticle.title}</h1>
            <p className="muted kb-meta">
              Updated {timeAgo(selectedArticle.updatedAt || selectedArticle.createdAt)}
            </p>

            {selectedArticle.tags?.length > 0 ? (
              <div className="chip-list" style={{ marginBottom: '1.2rem' }}>
                {selectedArticle.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="badge kb-tag"
                    onClick={() => {
                      setTag(t);
                      closeArticle();
                    }}
                  >
                    #{t}
                  </button>
                ))}
              </div>
            ) : null}

            <MarkdownRenderer content={selectedArticle.body} />
          </article>
        ) : (
          <div className="card kb-notfound">
            <h2>Article not found</h2>
            <p className="muted">This article may have been unpublished or removed.</p>
            <button type="button" className="btn btn-primary" onClick={closeArticle}>
              Browse all articles
            </button>
          </div>
        )
      ) : (
        <>
          <div className="kb-toolbar">
            <div className="kb-search">
              <input
                type="search"
                className="input"
                aria-label="Search knowledge base"
                placeholder="Search articles, symptoms, or tags…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search ? (
                <button
                  type="button"
                  className="kb-search-clear"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                >
                  ×
                </button>
              ) : null}
            </div>
            <select
              className="select kb-sort"
              aria-label="Sort articles"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Recently updated</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>

          {categories.length > 0 ? (
            <div className="kb-chips" role="group" aria-label="Filter by category">
              <button
                type="button"
                className={`kb-chip ${!category ? 'on' : ''}`}
                onClick={() => setCategory('')}
              >
                All <span className="kb-n">{articles.length}</span>
              </button>
              {categories.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  className={`kb-chip ${category === cat ? 'on' : ''}`}
                  onClick={() => setCategory(category === cat ? '' : cat)}
                >
                  {cat} <span className="kb-n">{count}</span>
                </button>
              ))}
            </div>
          ) : null}

          {tags.length > 0 ? (
            <div className="kb-chips kb-tagrow" role="group" aria-label="Filter by tag">
              <span className="kb-tagrow-label">Tags:</span>
              {tags.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`kb-chip sm ${tag === t ? 'on' : ''}`}
                  onClick={() => setTag(tag === t ? '' : t)}
                >
                  #{t}
                </button>
              ))}
            </div>
          ) : null}

          <div className="kb-count-row">
            <p className="muted kb-count">
              {filtered.length} article{filtered.length === 1 ? '' : 's'}
            </p>
            {hasFilters ? (
              <button type="button" className="kb-reset" onClick={resetFilters}>
                Reset filters
              </button>
            ) : null}
          </div>

          {filtered.length === 0 ? (
            <div className="card kb-empty">
              <p className="muted">No articles match your search.</p>
              {hasFilters ? (
                <button type="button" className="btn btn-ghost" onClick={resetFilters}>
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-auto">
              {filtered.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className="kb-card"
                  onClick={() => openArticle(a.id)}
                >
                  <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="badge">{a.category}</span>
                    {a.isPinned ? <span className="badge badge-warn">Pinned</span> : null}
                  </div>
                  <h3>{a.title}</h3>
                  <p className="muted kb-card-preview">{previewText(a.body)}</p>
                  <div className="kb-card-foot">
                    {(a.tags || []).slice(0, 3).map((t) => (
                      <span key={t} className="badge">
                        #{t}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
