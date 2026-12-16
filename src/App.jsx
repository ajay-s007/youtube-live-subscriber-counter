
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

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  if (value === null || value === undefined) return <>Hidden</>;
  return <>{formatNumber(display)}</>;
}

function getGrowth(history, days) {
  if (history.length < 2) return null;

  const latest = history[history.length - 1];
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

  const baseline = [...history]
    .reverse()
    .find((item) => new Date(item.time).getTime() <= cutoff);

  if (!baseline) return null;

  return Number(latest.subscribers) - Number(baseline.subscribers);
}

function GrowthGraph({ history }) {
  if (!history.length) {
    return (
      <div className="graph-empty">
        <TrendingUp size={30} />
        <p>No subscriber history found yet.</p>
        <small>Refresh your channel to collect subscriber snapshots.</small>
      </div>
    );
  }

  if (history.length === 1) {
    return (
      <div className="graph-empty">
        <TrendingUp size={30} />
        <p>Subscriber snapshot available</p>
        <strong>{formatNumber(history[0].subscribers)} subscribers</strong>
        <small>More data points are needed to show the growth graph.</small>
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
        <line
          x1="30"
          y1="170"
          x2="570"
          y2="170"
          className="graph-axis"
        />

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
        <span>
          {new Date(history[0].time).toLocaleDateString()}
        </span>
        <span>
          {new Date(history[history.length - 1].time).toLocaleDateString()}
        </span>
      </div>

      <small className="graph-note">
        {history.length} saved data points · Supabase database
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

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("subcount_theme") !== "light"
  );

  const [history, setHistory] = useState([]);

  const [graphRange, setGraphRange] = useState("7D");

  const [saved, setSaved] = useState(
    () => localStorage.getItem("subcount_saved") === "true"
  );

  const fetchChannel = useCallback(async (value) => {
    const response = await fetch(
      `/api/channel?handle=${encodeURIComponent(value)}`
    );

    const text = await response.text();
    let data;

    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(
        "Server returned an invalid response. Please try again."
      );
    }

    if (!response.ok) {
      throw new Error(data.error || "Could not load channel.");
    }

    return data;
  }, []);

  const fetchHistory = useCallback(async (channelId) => {
    if (!channelId) {
      setHistory([]);
      return;
    }

    try {
      const response = await fetch(
        `/api/channel?history=1&channelId=${encodeURIComponent(channelId)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "History loading failed.");
      }

      setHistory((data.history || []).map((item) => ({
        subscribers: Number(item.subscriber_count),
        time: item.recorded_at
      })));
    } catch (err) {
      console.error("Supabase history error:", err);
      setHistory([]);
    }
  }, []);

  const searchChannel = useCallback(async (value = query) => {
    const searchValue = value.trim();
    if (!searchValue) return;

    setLoading(true);
    setError("");

    try {
      const data = await fetchChannel(searchValue);

      setChannel(data);
      setQuery(searchValue);
      setLastUpdated(new Date());

      await fetchHistory(data.id);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [query, fetchChannel, fetchHistory]);

  const searchCompare = async () => {
    if (!compareQuery.trim() || compareLoading) return;

    setCompareLoading(true);
    setCompareError("");

    try {
      const data = await fetchChannel(compareQuery.trim());

      if (channel && data.id === channel.id) {
        throw new Error(
          "Choose a different channel for comparison."
        );
      }

      setCompareChannel(data);
      setCompareQuery(compareQuery.trim());
    } catch (err) {
      setCompareError(
        err.message || "Could not load comparison channel."
      );
    } finally {
      setCompareLoading(false);
    }
  };

  useEffect(() => {
    localStorage.setItem(
      "subcount_theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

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

  const dailyGrowth = useMemo(
    () => getGrowth(history, 1),
    [history]
  );

  const monthlyGrowth = useMemo(
    () => getGrowth(history, 30),
    [history]
  );

  const filteredHistory = useMemo(() => {
    if (graphRange === "ALL" || history.length === 0) {
      return history;
    }

    const days = Number(graphRange.replace("D", ""));
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

    const before = [...history]
      .reverse()
      .find(
        (item) => new Date(item.time).getTime() < cutoff
      );

    const recent = history.filter(
      (item) => new Date(item.time).getTime() >= cutoff
    );

    return before ? [before, ...recent] : recent;
  }, [history, graphRange]);

  const growth = useMemo(() => {
    if (filteredHistory.length < 2) return null;

    const first = filteredHistory[0];
    const latest = filteredHistory[filteredHistory.length - 1];

    return (
      Number(latest.subscribers) -
      Number(first.subscribers)
    );
  }, [filteredHistory]);

  const submit = (event) => {
    event.preventDefault();
    searchChannel();
  };

  const toggleSave = () => {
    const next = !saved;
    setSaved(next);
    localStorage.setItem("subcount_saved", String(next));
  };

  const shareChannel = async () => {
    const url = window.location.origin;

    const shareData = {
      title: `${channel.title} - SUBCOUNT`,
      text: `Track ${channel.title} on SUBCOUNT!`,
      url
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        await navigator.clipboard.writeText(url);
        alert("Website link copied!");
      }
    } catch (err) {
      if (err.name !== "AbortError") {
        alert("Unable to share. Please copy the website link.");
      }
    }
  };

  return (
    <main className={`page ${darkMode ? "dark" : "light"}`}>
      <nav className="nav">
        <a className="brand" href="/">
          <span className="brand-icon">
            <Youtube size={23} fill="currentColor" />
          </span>
          <span>
            SUB<span className="red">COUNT</span>
          </span>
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
          Watch the numbers<br />
          <span>move.</span>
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

          <button
            type="submit"
            disabled={loading || !query.trim()}
          >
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
            <img
              className="avatar"
              src={channel.thumbnail}
              alt={channel.title}
            />

            <div className="channel-info">
              <h2>{channel.title}</h2>
              <p>
                {channel.handle
                  ? (
                    channel.handle.startsWith("@")
                      ? channel.handle
                      : `@${channel.handle}`
                  )
                  : channel.id}
              </p>
            </div>

            <button
              className="refresh"
              onClick={() => searchChannel(channel.handle || channel.id)}
              disabled={loading}
            >
              <RefreshCw
                size={16}
                className={loading ? "spin" : ""}
              />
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
              <CalendarDays />
              <span>Daily subscribers</span>
              <strong className={
                dailyGrowth === null
                  ? ""
                  : dailyGrowth >= 0
                    ? "growth-positive"
                    : "growth-negative"
              }>
                {dailyGrowth === null
                  ? "Collecting"
                  : `${dailyGrowth > 0 ? "+" : ""}${formatNumber(dailyGrowth)}`}
              </strong>
            </div>

            <div className="stat-card">
              <TrendingUp />
              <span>Monthly subscribers</span>
              <strong className={
                monthlyGrowth === null
                  ? ""
                  : monthlyGrowth >= 0
                    ? "growth-positive"
                    : "growth-negative"
              }>
                {monthlyGrowth === null
                  ? "Collecting"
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
                <h3>
                  <TrendingUp size={19} /> Subscriber Growth
                </h3>
                <p>Saved subscriber count history</p>
              </div>

              {growth !== null && (
                <strong className={
                  growth >= 0
                    ? "growth-positive"
                    : "growth-negative"
                }>
                  {growth > 0 ? "+" : ""}
                  {formatNumber(growth)}
                </strong>
              )}
            </div>

            <div style={{
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
              margin: "16px 0"
            }}>
              {["1D", "7D", "30D", "ALL"].map((range) => (
                <button
                  key={range}
                  type="button"
                  className="refresh"
                  onClick={() => setGraphRange(range)}
                  style={{
                    background:
                      graphRange === range ? "#e62117" : undefined,
                    color:
                      graphRange === range ? "#ffffff" : undefined
                  }}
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
                <h3>
                  <GitCompareArrows size={19} /> Compare Channels
                </h3>
                <p>
                  Compare subscriber counts with another channel
                </p>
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

              <button
                disabled={compareLoading || !compareQuery.trim()}
              >
                {compareLoading ? "LOADING..." : "COMPARE"}
              </button>
            </form>

            {compareError && (
              <div className="error">{compareError}</div>
            )}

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
                  <span>
                    {formatNumber(compareChannel.subscribers)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="history-card">
            <div className="section-heading">
              <div>
                <h3>Creator Tools</h3>
                <p>Share your channel tracker or save this page.</p>
              </div>
            </div>

            <div style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              marginTop: "18px"
            }}>
              <button className="refresh" onClick={shareChannel}>
                <Share2 size={17} /> Share
              </button>

              <button className="refresh" onClick={toggleSave}>
                {saved
                  ? <BookmarkCheck size={17} />
                  : <Bookmark size={17} />}
                {saved ? "Saved" : "Save"}
              </button>
            </div>
          </div>

          <p className="notice">
            YouTube may round public subscriber counts. This page checks the
            YouTube API periodically; it is not an exact real-time counter.
            Subscriber history is stored in the Supabase database.
          </p>
        </section>
      ) : (
        <section className="empty">
          <div className="empty-icon">
            <Youtube size={32} />
          </div>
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





