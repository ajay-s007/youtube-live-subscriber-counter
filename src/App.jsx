import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Youtube, Search, RefreshCw, Eye, Video, Users, Radio,
  Moon, Sun, GitCompareArrows, TrendingUp, Clock,
  Share2, Bookmark, BookmarkCheck, CalendarDays
} from "lucide-react";

const formatNumber = (value) => {
  if (value === null || value === undefined) return "Hidden";
  return Number(value).toLocaleString("en-IN");
};

function AnimatedNumber({ value }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (value === null || value === undefined) return;

    const target = Number(value);
    if (!Number.isFinite(target)) return;

    const start = performance.now();
    const duration = 900;
    let frame;

    const animate = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));

      if (progress < 1) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (value === null || value === undefined) return <>Hidden</>;
  return <>{formatNumber(display)}</>;
}

function GrowthGraph({ history }) {
  if (history.length < 2) {
    return (
      <div className="graph-empty">
        <TrendingUp size={30} />
        <p>Collecting subscriber history...</p>
        <small>Refresh this channel over time to build your graph.</small>
      </div>
    );
  }

  const values = history.map((item) => Number(item.subscribers));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const points = values.map((value, index) => {
    const x = 30 + (index / (values.length - 1)) * 540;
    const y = 170 - ((value - min) / range) * 130;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="graph-wrap">
      <svg viewBox="0 0 600 210" className="growth-svg">
        <line x1="30" y1="170" x2="570" y2="170" className="graph-axis" />
        <polyline points={points} className="graph-line" />
        {points.split(" ").map((point, index) => {
          const [x, y] = point.split(",");
          return (
            <circle
              key={index}
              cx={x}
              cy={y}
              r="4"
              className="graph-dot"
            />
          );
        })}
      </svg>

      <div className="graph-labels">
        <span>{new Date(history[0].time).toLocaleDateString()}</span>
        <span>
          {new Date(history[history.length - 1].time).toLocaleDateString()}
        </span>
      </div>

      <small className="graph-note">
        {history.length} saved data points
      </small>
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState("@ajaytruthx");
  const [channel, setChannel] = useState(null);

  const [compareQuery, setCompareQuery] = useState("");
  const [compareChannel, setCompareChannel] = useState(null);

  const [error, setError] = useState("");
  const [compareError, setCompareError] = useState("");

  const [loading, setLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);

  const [lastUpdated, setLastUpdated] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("subcount_theme") !== "light";
  });

  const [history, setHistory] = useState([]);
  const [graphRange, setGraphRange] = useState("7D");

  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("subcount_saved") || "[]");
    } catch {
      return [];
    }
  });

  const fetchChannel = useCallback(async (value) => {
    const response = await fetch(
      `/api/channel?handle=${encodeURIComponent(value)}`
    );

    const text = await response.text();
    let data;

    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("Server returned an invalid response. Please try again.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Could not load channel.");
    }

    return data;
  }, []);

  const fetchHistory = useCallback(async (channelId) => {
    try {
      const response = await fetch(
        `/api/channel?history=1&channelId=${encodeURIComponent(channelId)}`
      );

      if (!response.ok) return [];

      const data = await response.json();

      return (data.history || []).map((item) => ({
        subscribers: Number(
          item.subscriber_count ?? item.subscribers ?? 0
        ),
        time: item.recorded_at ?? item.time
      }));
    } catch {
      return [];
    }
  }, []);

  const searchChannel = useCallback(async (value = query) => {
    const searchValue = value.trim();
    if (!searchValue || loading) return;

    setLoading(true);
    setError("");

    try {
      const data = await fetchChannel(searchValue);

      setChannel(data);
      setQuery(searchValue);
      setLastUpdated(new Date());

      const historyData = await fetchHistory(data.id);
      setHistory(historyData);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [query, loading, fetchChannel, fetchHistory]);

  const searchCompare = async () => {
    if (!compareQuery.trim() || compareLoading) return;

    setCompareLoading(true);
    setCompareError("");

    try {
      const data = await fetchChannel(compareQuery.trim());

      if (channel && data.id === channel.id) {
        throw new Error("Choose a different channel for comparison.");
      }

      setCompareChannel(data);
      setCompareQuery(compareQuery.trim());
    } catch (err) {
      setCompareError(err.message || "Could not load comparison channel.");
    } finally {
      setCompareLoading(false);
    }
  };

  useEffect(() => {
    localStorage.setItem("subcount_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("subcount_saved", JSON.stringify(saved));
  }, [saved]);

  useEffect(() => {
    if (!channel || !autoRefresh) return;

    const timer = window.setInterval(() => {
      searchChannel(channel.handle || channel.id);
    }, 60000);

    return () => window.clearInterval(timer);
  }, [channel, autoRefresh, searchChannel]);

  useEffect(() => {
    searchChannel("@ajaytruthx");
  }, []);

  const filteredHistory = useMemo(() => {
    if (!history.length) return [];

    const now = Date.now();
    let duration = Infinity;

    if (graphRange === "1D") duration = 24 * 60 * 60 * 1000;
    if (graphRange === "7D") duration = 7 * 24 * 60 * 60 * 1000;
    if (graphRange === "30D") duration = 30 * 24 * 60 * 60 * 1000;

    return history.filter((item) => {
      return now - new Date(item.time).getTime() <= duration;
    });
  }, [history, graphRange]);

  const getGrowth = (days) => {
    if (history.length < 2) return null;

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const recent = history.filter(
      (item) => new Date(item.time).getTime() >= cutoff
    );

    if (recent.length < 2) return null;

    return (
      Number(recent[recent.length - 1].subscribers) -
      Number(recent[0].subscribers)
    );
  };

  const dailyGrowth = getGrowth(1);
  const monthlyGrowth = getGrowth(30);

  const growth = useMemo(() => {
    if (filteredHistory.length < 2) return null;

    return (
      Number(filteredHistory[filteredHistory.length - 1].subscribers) -
      Number(filteredHistory[0].subscribers)
    );
  }, [filteredHistory]);

  const submit = (event) => {
    event.preventDefault();
    searchChannel();
  };

  const toggleSave = () => {
    if (!channel) return;

    const exists = saved.some((item) => item.id === channel.id);

    if (exists) {
      setSaved(saved.filter((item) => item.id !== channel.id));
    } else {
      setSaved([
        ...saved,
        {
          id: channel.id,
          title: channel.title,
          handle: channel.handle || channel.id
        }
      ]);
    }
  };

  const isSaved = channel
    ? saved.some((item) => item.id === channel.id)
    : false;

  const shareChannel = async () => {
    if (!channel) return;

    const shareUrl = `https://www.youtube.com/channel/${channel.id}`;
    const shareData = {
      title: channel.title,
      text: `Check out ${channel.title} on YouTube!`,
      url: shareUrl
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(shareUrl);
        alert("Channel link copied!");
      }
    } catch {
      // Sharing cancelled or unavailable.
    }
  };

  return (
    <main className={`page ${darkMode ? "dark" : "light"}`}>
      <nav className="nav">
        <a className="brand" href="/">
          <span className="brand-icon">
            <Youtube size={23} fill="currentColor" />
          </span>
          <span>SUB<span className="red">COUNT</span></span>
        </a>

        <div className="nav-right">
          <span className="live-label">
            <span className="pulse" /> CHANNEL TRACKER
          </span>

          <button
            className="theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle theme"
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </nav>

      <section className="hero">
        <div className="eyebrow">
          <Radio size={14} /> YOUTUBE CHANNEL ANALYTICS
        </div>

        <h1>
          Every Subscriber<br />
          <span>Counts.</span>
        </h1>

        <p className="subtitle">
          Track subscribers, views, videos and channel growth in one place.
        </p>

        <form className="search" onSubmit={submit}>
          <Search size={20} />

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter @handle, channel ID or URL"
            aria-label="YouTube channel"
          />

          <button type="submit" disabled={loading || !query.trim()}>
            {loading ? "LOADING..." : "TRACK CHANNEL"}
          </button>
        </form>

        <p className="hint">
          Example: @MrBeast or a channel ID starting with UC
        </p>

        {error && <div className="error">{error}</div>}
      </section>

      {channel ? (
        <section className="result">
          <div className="channel-head">
            <img className="avatar" src={channel.thumbnail} alt="" />

            <div className="channel-info">
              <h2>{channel.title}</h2>
              <p>
                {channel.handle
                  ? channel.handle.startsWith("@")
                    ? channel.handle
                    : `@${channel.handle}`
                  : channel.id}
              </p>
            </div>

            <button
              className="refresh"
              onClick={() => searchChannel(channel.handle || channel.id)}
              disabled={loading}
            >
              <RefreshCw size={16} className={loading ? "spin" : ""} />
              Refresh
            </button>
          </div>

          <div className="main-count">
            <div className="count-label">
              <span className="pulse" /> PUBLIC SUBSCRIBERS
            </div>

            <div className="count">
              {channel.hiddenSubscribers
                ? "Hidden"
                : <AnimatedNumber value={channel.subscribers} />}
            </div>

            <div className="updated">
              <Clock size={13} />
              Last checked: {lastUpdated?.toLocaleTimeString() || "—"}
            </div>
          </div>

          <div className="stats">
            <div className="stat-card">
              <Users />
              <span>Subscribers</span>
              <strong>{formatNumber(channel.subscribers)}</strong>
            </div>

            <div className="stat-card">
              <Eye />
              <span>Total views</span>
              <strong>{formatNumber(channel.views)}</strong>
            </div>

            <div className="stat-card">
              <Video />
              <span>Total videos</span>
              <strong>{formatNumber(channel.videos)}</strong>
            </div>

            <div className="stat-card">
              <TrendingUp />
              <span>Daily subscribers</span>
              <strong>
                {dailyGrowth === null
                  ? "—"
                  : `${dailyGrowth > 0 ? "+" : ""}${formatNumber(dailyGrowth)}`}
              </strong>
            </div>

            <div className="stat-card">
              <CalendarDays />
              <span>Monthly subscribers</span>
              <strong>
                {monthlyGrowth === null
                  ? "—"
                  : `${monthlyGrowth > 0 ? "+" : ""}${formatNumber(monthlyGrowth)}`}
              </strong>
            </div>
          </div>

          <label className="auto">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh every 60 seconds
          </label>

          <div className="history-card">
            <div className="section-heading">
              <div>
                <h3><TrendingUp size={19} /> Subscriber Growth</h3>
                <p>Saved subscriber count history</p>
              </div>

              {growth !== null && (
                <strong className={growth >= 0 ? "growth-positive" : "growth-negative"}>
                  {growth > 0 ? "+" : ""}{formatNumber(growth)}
                </strong>
              )}
            </div>

            <div className="range-buttons">
              {["1D", "7D", "30D", "ALL"].map((range) => (
                <button
                  key={range}
                  className={graphRange === range ? "active" : ""}
                  onClick={() => setGraphRange(range)}
                >
                  {range}
                </button>
              ))}
            </div>

            <GrowthGraph history={filteredHistory} />
          </div>

          <div className="compare-card">
            <div className="section-heading">
              <div>
                <h3><GitCompareArrows size={19} /> Compare Channels</h3>
                <p>Compare subscriber counts with another channel</p>
              </div>
            </div>

            <form
              className="compare-search"
              onSubmit={(e) => {
                e.preventDefault();
                searchCompare();
              }}
            >
              <input
                value={compareQuery}
                onChange={(e) => setCompareQuery(e.target.value)}
                placeholder="Enter another @handle or channel ID"
              />

              <button disabled={compareLoading || !compareQuery.trim()}>
                {compareLoading ? "LOADING..." : "COMPARE"}
              </button>
            </form>

            {compareError && <div className="error">{compareError}</div>}

            {compareChannel && (
              <div className="comparison">
                <div className="comparison-item">
                  <img src={channel.thumbnail} alt="" />
                  <strong>{channel.title}</strong>
                  <span>{formatNumber(channel.subscribers)}</span>
                </div>

                <div className="versus">VS</div>

                <div className="comparison-item">
                  <img src={compareChannel.thumbnail} alt="" />
                  <strong>{compareChannel.title}</strong>
                  <span>{formatNumber(compareChannel.subscribers)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="creator-tools">
            <button onClick={shareChannel}>
              <Share2 size={17} /> Share Channel
            </button>

            <button onClick={toggleSave}>
              {isSaved
                ? <BookmarkCheck size={17} />
                : <Bookmark size={17} />}
              {isSaved ? "Saved" : "Save Channel"}
            </button>
          </div>

          {saved.length > 0 && (
            <div className="saved-channels">
              <h3><Bookmark size={18} /> Saved Channels</h3>

              {saved.map((item) => (
                <button
                  key={item.id}
                  onClick={() => searchChannel(item.handle)}
                >
                  {item.title}
                </button>
              ))}
            </div>
          )}

          <p className="notice">
            YouTube may round public subscriber counts. This page checks the
            YouTube API periodically; it is not an exact real-time counter.
            Historical data is saved when the channel API is checked.
          </p>
        </section>
      ) : (
        <section className="empty">
          <div className="empty-icon"><Youtube size={32} /></div>
          <h3>Your channel stats appear here</h3>
          <p>Search for a public YouTube channel to get started.</p>
        </section>
      )}

      <footer>
        Made for creators <span>•</span> Data from YouTube Data API
      </footer>
    </main>
  );
    }
