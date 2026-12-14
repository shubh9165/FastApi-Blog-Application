import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, dateLabel, imageUrl } from '../lib/api';

function PostCard({ post }) {
  const author = post.author;

  return (
    <article className="content-section post-card">
      <div className="flex items-start gap-4">
        <img
          className="article-img shrink-0"
          src={imageUrl(author?.image_path)}
          alt={`${author?.username || 'User'} profile`}
        />
        <div className="post-body">
          <div className="article-metadata">
            <Link to={`/users/${author?.id}/posts`}>{author?.username || 'Unknown author'}</Link>
            <span className="metadata-dot" aria-hidden="true">·</span>
            <time dateTime={post.date_posted}>{dateLabel(post.date_posted)}</time>
          </div>
          <h2 className="mt-2">
            <Link className="article-title" to={`/posts/${post.id}`}>{post.title}</Link>
          </h2>
          <p className="article-content">{post.content}</p>
        </div>
      </div>
    </article>
  );
}

export function Home() {
  const [posts, setPosts] = useState([]);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const limit = 5;

  async function load(reset = false) {
    setLoading(true);
    setError('');
    try {
      const offset = reset ? 0 : skip;
      const response = await api(`/api/posts?skip=${offset}&limit=${limit}`);
      setPosts(current => reset ? response.posts : [...current, ...response.posts]);
      setSkip(offset + response.posts.length);
      setHasMore(response.has_more);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(true); }, []);

  return (
    <>
      <div className="feed-heading">
        <div>
          <p className="eyebrow">THE COMMUNITY JOURNAL</p>
          <h1>Latest stories</h1>
          <p className="feed-subtitle">Fresh ideas and perspectives from our writers.</p>
        </div>
      </div>
      {posts.map(post => <PostCard key={post.id} post={post} />)}
      {error && <p className="form-alert" role="alert">{error}</p>}
      {loading && !posts.length && <div className="empty-state" role="status">Finding the latest stories…</div>}
      {!loading && !error && !posts.length && (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">✦</span>
          <strong>No stories just yet.</strong>
          <p>Check back soon for something new to read.</p>
        </div>
      )}
      {hasMore && (
        <div className="load-more">
          <button className="btn btn-outline" onClick={() => load()} disabled={loading}>
            {loading ? 'Loading stories…' : 'Load more stories'}
          </button>
        </div>
      )}
    </>
  );
}

export function UserPosts() {
  const { userId } = useParams();
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [skip, setSkip] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(reset = false) {
    setLoading(true);
    setError('');
    try {
      const offset = reset ? 0 : skip;
      const [profile, response] = await Promise.all([
        api(`/api/users/${userId}`),
        api(`/api/users/${userId}/posts?skip=${offset}&limit=5`),
      ]);
      setUser(profile);
      setPosts(current => reset ? response.posts : [...current, ...response.posts]);
      setSkip(offset + response.posts.length);
      setHasMore(response.has_more);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(true); }, [userId]);

  return (
    <>
      {user && (
        <div className="feed-heading">
          <div>
            <p className="eyebrow">WRITER ARCHIVE</p>
            <h1>Stories by {user.username}</h1>
            <p className="feed-subtitle">A collection of ideas from this writer.</p>
          </div>
        </div>
      )}
      {posts.map(post => <PostCard key={post.id} post={post} />)}
      {error && <p className="form-alert" role="alert">{error}</p>}
      {loading && !posts.length && <div className="empty-state" role="status">Loading stories…</div>}
      {!loading && !error && !posts.length && user && (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">✦</span>
          <strong>No stories from this writer yet.</strong>
        </div>
      )}
      {hasMore && (
        <div className="load-more">
          <button className="btn btn-outline" onClick={() => load()} disabled={loading}>
            {loading ? 'Loading stories…' : 'Load more stories'}
          </button>
        </div>
      )}
    </>
  );
}

export function PostDetail() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [user, setUser] = useState(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const response = await api(`/api/posts/${postId}`);
      setPost(response);
      setTitle(response.title);
      setContent(response.content);
      if (localStorage.getItem('blog_token')) {
        api('/api/users/me').then(setUser).catch(() => setUser(null));
      }
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  useEffect(() => { load(); }, [postId]);

  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api(`/api/posts/${postId}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, content }),
      });
      setEditing(false);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function remove() {
    if (!confirm('Delete this post? This action cannot be undone.')) return;
    setError('');
    try {
      await api(`/api/posts/${postId}`, { method: 'DELETE' });
      navigate('/');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (error && !post) return <p className="form-alert" role="alert">{error}</p>;
  if (!post) return <div className="empty-state" role="status">Loading story…</div>;

  return (
    <>
      <article className="content-section post-detail">
        <div className="flex items-start gap-4">
          <img
            className="article-img shrink-0"
            src={imageUrl(post.author?.image_path)}
            alt={`${post.author?.username || 'User'} profile`}
          />
          <div className="post-body">
            <div className="article-metadata">
              <Link to={`/users/${post.author?.id}/posts`}>{post.author?.username || 'Unknown author'}</Link>
              <span className="metadata-dot" aria-hidden="true">·</span>
              <time dateTime={post.date_posted}>{dateLabel(post.date_posted)}</time>
            </div>
            <h1 className="article-title">{post.title}</h1>
            <p className="article-content">{post.content}</p>
            {user?.id === post.user_id && (
              <div className="post-actions">
                <button className="btn btn-outline" onClick={() => setEditing(true)}>Edit story</button>
                <button className="btn btn-danger" onClick={remove}>Delete story</button>
              </div>
            )}
          </div>
        </div>
      </article>
      {error && <p className="form-alert" role="alert">{error}</p>}
      {editing && (
        <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && setEditing(false)}>
          <form className="modal" onSubmit={save}>
            <div className="modal-heading">
              <div><p className="eyebrow">EDIT YOUR STORY</p><h2>Make it yours</h2></div>
              <button type="button" className="icon-btn modal-close" onClick={() => setEditing(false)} aria-label="Close">✕</button>
            </div>
            {error && <p className="form-alert" role="alert">{error}</p>}
            <div className="form-group">
              <label className="form-label" htmlFor="edit-post-title">Title</label>
              <input id="edit-post-title" className="field" maxLength="100" value={title} onChange={event => setTitle(event.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-post-content">Your story</label>
              <textarea id="edit-post-content" className="field" rows="6" value={content} onChange={event => setContent(event.target.value)} required />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-outline" onClick={() => setEditing(false)}>Cancel</button>
              <button className="btn btn-primary">Save changes</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
