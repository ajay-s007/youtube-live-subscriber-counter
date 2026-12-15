import { useCallback, useEffect, useRef, useState } from "react";
import { Youtube, Search, RefreshCw, Eye, Video, Users, Radio } from "lucide-react";

const formatNumber = (value) => {
  if (value === null || value === undefined) return "Hidden";
  return Number(value).toLocaleString("en-IN");
};

export default function App() {
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const inputRef = useRef(null);
  const busyRef = useRef(false);

  const searchChannel = useCallback(async (value = query) => {
    const handle = value.trim();
    if (!handle || busyRef.current) return;

    busyRef.current = true;
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/channel?handle=${encodeURIComponent(handle)}`);
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Could not load channel.");
      setChannel(data);
      setQuery(handle);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  }, [query]);

  useEffect(() => {
    if (!channel || !autoRefresh) return undefined;
    const timer = window.setInterval(() => {
      searchChannel(channel.handle || channel.id);
    }, 60000);
    return () => window.clearInterval(timer);
  }, [channel, autoRefresh, searchChannel]);

  const submit = (event) => {
    event.preventDefault();
    searchChannel();
  };

  return (
    <main className="page">
      <nav className="nav">
        <a className="brand" href="/">
          <span className="brand-icon"><Youtube size={22} fill="currentColor" /></span>
          <span>SUB<span className="red">COUNT</span></span>
        </a>
        <span className="live-label"><span className="pulse" /> CHANNEL TRACKER</span>
      </nav>

      <section className="hero">
        <div className="eyebrow"><Radio size={14} /> YOUTUBE CHANNEL ANALYTICS</div>
        <h1>Watch the numbers<br /><span>move.</span></h1>
        <p className="subtitle">
          Track a YouTube channel's public subscriber count, views and videos in one place.
        </p>

        <form className="search" onSubmit={submit}>
          <Search size={20} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter channel @handle or channel ID"
            aria-label="YouTube channel handle or ID"
          />
          <button type="submit" disabled={loading || !query.trim()}>
            {loading ? "LOADING..." : "TRACK CHANNEL"}
          </button>
        </form>
        <p className="hint">Example: @MrBeast or a channel ID starting with UC</p>
        {error && <div className="error">{error}</div>}
      </section>

      {channel ? (
        <section className="result">
          <div className="channel-head">
            <img className="avatar" src={channel.thumbnail} alt="" />
            <div className="channel-info">
              <h2>{channel.title}</h2>
              <p>{channel.handle ? (channel.handle.startsWith("@") ? channel.handle : `@${channel.handle}`) : channel.id}</p>
            </div>
            <button className="refresh" onClick={() => searchChannel(channel.handle || channel.id)} disabled={loading}>
              <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
            </button>
          </div>

          <div className="main-count">
            <div className="count-label"><span className="pulse" /> PUBLIC SUBSCRIBERS</div>
            <div className="count">
              {channel.hiddenSubscribers ? "Hidden" : formatNumber(channel.subscribers)}
            </div>
            <div className="updated">Last checked: {lastUpdated?.toLocaleTimeString() || "—"}</div>
          </div>

          <div className="stats">
            <div className="stat-card"><Users /><span>Subscribers</span><strong>{formatNumber(channel.subscribers)}</strong></div>
            <div className="stat-card"><Eye /><span>Total views</span><strong>{formatNumber(channel.views)}</strong></div>
            <div className="stat-card"><Video /><span>Total videos</span><strong>{formatNumber(channel.videos)}</strong></div>
          </div>

          <label className="auto">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
            Auto-refresh every 60 seconds
          </label>
          <p className="notice">
            Note: YouTube may round public subscriber counts. This page checks the YouTube API periodically;
            it is not an exact real-time counter.
          </p>
        </section>
      ) : (
        <section className="empty">
          <div className="empty-icon"><Youtube size={32} /></div>
          <h3>Your channel stats appear here</h3>
          <p>Search for a public YouTube channel to get started.</p>
        </section>
      )}

      <footer>Made for creators <span>•</span> Data from YouTube Data API</footer>
    </main>
  );
}
