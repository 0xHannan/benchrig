import { Link } from 'react-router-dom';
import { timeAgo } from '../../utils/timeAgo';
import './forum.css';

function truncateBody(s) {
  if (!s) return '';
  const cleaned = s.replace(/[#*`\n]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 160 ? `${cleaned.slice(0, 160)}…` : cleaned;
}

export default function ForumPostCard({ post }) {
  const authorName = post.author?.displayName || post.authorName || 'Anonymous';
  const tags = Array.isArray(post.tags) ? post.tags : [];
  const ratingCount = Number(post.ratingCount || 0);
  const avgRating = Number(post.avgRating || 0);
  const createdMs = post.createdAt ? new Date(post.createdAt).getTime() : 0;
  const updatedMs = post.updatedAt ? new Date(post.updatedAt).getTime() : 0;
  const isEdited = updatedMs > createdMs + 60_000;

  return (
    <Link className="post-card" to={`/forum/${post.id}`}>
      <div className="pc-head">
        <h3>{post.title}</h3>
        {ratingCount > 0 ? (
          <span
            className="pc-rating"
            title={`${ratingCount} rating${ratingCount === 1 ? '' : 's'}`}
          >
            ★ {avgRating.toFixed(1)}
          </span>
        ) : (
          <span className="pc-rating muted" title="No ratings yet">
            ★ –
          </span>
        )}
      </div>
      <p className="pc-body">{truncateBody(post.body)}</p>
      {tags.length > 0 ? (
        <div className="pc-tags">
          {tags.map((t) => (
            <span key={t} className="badge">
              #{t}
            </span>
          ))}
        </div>
      ) : null}
      <div className="pc-meta">
        <span className="pc-author">{authorName}</span>
        <span className="muted pc-stats">
          {post.commentCount ?? 0} {post.commentCount === 1 ? 'reply' : 'replies'} · {timeAgo(post.createdAt)}
          {isEdited ? ' · edited' : ''}
        </span>
      </div>
    </Link>
  );
}
