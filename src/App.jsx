
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Youtube, Search, RefreshCw, Eye, Video, Users, Radio,
  Moon, Sun, GitCompareArrows, TrendingUp, Clock,
  Share2, Bookmark, BookmarkCheck, CalendarDays,
  Home, LayoutDashboard, ArrowUpRight, Activity,
  History, X, ExternalLink, Play, ChevronRight
} from "lucide-react";

const API_URL = "/api/channel";
const REFRESH_INTERVAL = 60000;

const POPULAR_CHANNELS = [
  "@MrBeast",
  "@TSeries",
  "@YouTube",
  "@PewDiePie",
  "@CarryMinati",
  "@SonyMusicIndia",
  "@ajaytruthx"
];

const formatNumber = (value) => {
  if (value === null || value === undefined) return "Hidden";
  return Number(value).toLocaleString("en-IN");
};

const formatCompact = (value) => {
  if (value === null || value === undefined) return "Hidden";
  return Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 2
  }).format(Number(value));
};

const formatTime = (date) => {
  if (!date) return "--:--:--";
  return new Date(date).toLocaleTimeString("en-IN");
};

const formatDate = (date) => {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const getGrowth = (current, previous) => {
  if (current == null || previous == null) return 0;
  return Number(current) - Number(previous);
};

const getChannelInput = (value) => {
  const input = value.trim();
  if (!input) return "";

  if (input.includes("youtube.com/")) {
    const parts = input.split("youtube.com/")[1]?.split("/");
    if (parts?.[0] === "channel") return parts[1] || input;
    if (parts?.[0] === "@" || parts?.[0]?.startsWith("@")) {
      return parts[0];
    }
    if (parts?.[0] === "user") return parts[1] || input;
  }

  return input;
};

export default function App() {
  const [screen, setScreen] = useState("home");
  const [searchValue, setSearchValue] = useState("");
  const [channel, setChannel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastChecked, setLastChecked] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyRange, setHistoryRange] = useState("7D");
  const [activity, setActivity] = useState([]);

  const [darkMode, setDarkMode] = useState(true);
  const [savedChannels, setSavedChannels] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("subcount_saved") || "[]");
    } catch {
      return [];
    }
  });

  const [recentChannels, setRecentChannels] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("subcount_recent") || "[]");
    } catch {
      return [];
    }
  });

  const [compareValue, setCompareValue] = useState("");
  const [compareChannel, setCompareChannel] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [showCompare, setShowCompare] = useState(false);

  const [activeTab, setActiveTab] = useState("overview");
  const [now, setNow] = useState(new Date());

  const fetchChannel = useCallback(async (value, isRefresh = false) => {
    const query = getChannelInput(value || searchValue);
    if (!query || loading) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}?channel=${encodeURIComponent(query)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to fetch channel data.");
      }

      const previous = channel;

      setChannel(data);
      setLastChecked(new Date());

      setActivity((old) => [
        {
          id: Date.now(),
          subscribers: data.subscriberCount,
          views: data.viewCount,
          time: new Date()
        },
        ...old
      ].slice(0, 20));

      const recentItem = {
        id: data.id,
        title: data.title,
        thumbnail: data.thumbnail,
        handle: data.customUrl || query
      };

      setRecentChannels((old) => {
        const updated = [
          recentItem,
          ...old.filter((item) => item.id !== data.id)
        ].slice(0, 8);

        localStorage.setItem("subcount_recent", JSON.stringify(updated));
        return updated;
      });

      setScreen("dashboard");

      if (!isRefresh) {
        setActiveTab("overview");
      }

      if (previous?.id !== data.id) {
        setHistory([]);
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [searchValue, loading, channel]);

  const loadHistory = useCallback(async (channelId) => {
    if (!channelId) return;

    try {
      const response = await fetch(
        `${API_URL}?history=1&channelId=${encodeURIComponent(channelId)}`
      );

      const data = await response.json();

      if (response.ok) {
        setHistory(data.history || []);
      }
    } catch (err) {
      console.error("History loading failed:", err);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!channel?.id) return;

    loadHistory(channel.id);

    const timer = setInterval(() => {
      fetchChannel(channel.customUrl || channel.id, true);
    }, REFRESH_INTERVAL);

    return () => clearInterval(timer);
  }, [channel?.id, channel?.customUrl, loadHistory, fetchChannel]);

  useEffect(() => {
    localStorage.setItem("subcount_saved", JSON.stringify(savedChannels));
  }, [savedChannels]);

  const toggleSave = () => {
    if (!channel) return;

    setSavedChannels((old) => {
      const exists = old.some((item) => item.id === channel.id);

      if (exists) {
        return old.filter((item) => item.id !== channel.id);
      }

      return [
        {
          id: channel.id,
          title: channel.title,
          thumbnail: channel.thumbnail,
          handle: channel.customUrl
        },
        ...old
      ];
    });
  };

  const isSaved = channel
    ? savedChannels.some((item) => item.id === channel.id)
    : false;

  const refreshChannel = () => {
    if (channel) {
      fetchChannel(channel.customUrl || channel.id, true);
    }
  };

  const searchPopular = (value) => {
    setSearchValue(value);
    fetchChannel(value);
  };

  const loadComparison = async () => {
    if (!compareValue.trim()) return;

    setCompareLoading(true);

    try {
      const response = await fetch(
        `${API_URL}?channel=${encodeURIComponent(getChannelInput(compareValue))}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load comparison channel.");
      }

      setCompareChannel(data);
      setShowCompare(true);
    } catch (err) {
      setError(err.message || "Comparison failed.");
    } finally {
      setCompareLoading(false);
    }
  };

  const filteredHistory = useMemo(() => {
    if (!history.length) return [];

    const cutoff = {
      "1D": 24 * 60 * 60 * 1000,
      "7D": 7 * 24 * 60 * 60 * 1000,
      "30D": 30 * 24 * 60 * 60 * 1000,
      "ALL": Infinity
    }[historyRange];

    if (cutoff === Infinity) return history;

    const limit = Date.now() - cutoff;

    return history.filter(
      (item) => new Date(item.recorded_at).getTime() >= limit
    );
  }, [history, historyRange]);

  const subscriberGrowth = useMemo(() => {
    if (history.length < 2) return 0;

    return getGrowth(
      history[history.length - 1].subscriber_count,
      history[0].subscriber_count
    );
  }, [history]);

  const viewGrowth = useMemo(() => {
    if (history.length < 2) return 0;

    return getGrowth(
      history[history.length - 1].total_views,
      history[0].total_views
    );
  }, [history]);

  const dashboardTitle = channel?.title || "Your Channel";
  const subscriberCount = channel?.subscriberCount ?? null;
  const viewCount = channel?.viewCount ?? null;
  const videoCount = channel?.videoCount ?? null;

  return (
    <div className={`app ${darkMode ? "dark" : "light"}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon"><Youtube size={25} /></div>
          <div>
            <h2>SUBCOUNT</h2>
            <span>CHANNEL TRACKER</span>
          </div>
        </div>

        <div className="top-actions">
          {channel && (
            <button className="icon-btn" onClick={refreshChannel}>
              <RefreshCw size={18} />
            </button>
          )}
          <button
            className="icon-btn"
            onClick={() => setDarkMode(!darkMode)}
          >
            {darkMode ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      {screen === "home" ? (
        <main className="home-screen">
          <section className="hero">
            <span className="eyebrow">
              <Radio size={14} /> YOUTUBE CHANNEL ANALYTICS
            </span>

            <h1>
              Watch the numbers
              <span> move.</span>
            </h1>

            <p>
              Track subscribers, views, videos and channel growth
              in one place.
            </p>

            <form
              className="search-box"
              onSubmit={(event) => {
                event.preventDefault();
                fetchChannel(searchValue);
              }}
            >
              <Search size={20} />
              <input
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Enter @channel or channel URL"
              />
              <button type="submit" disabled={loading}>
                {loading ? "Loading..." : "TRACK"}
              </button>
            </form>

            {error && <p className="error-message">{error}</p>}

            <div className="popular-searches">
              <span>POPULAR CHANNELS</span>
              <div className="popular-list">
                {POPULAR_CHANNELS.map((item) => (
                  <button
                    key={item}
                    onClick={() => searchPopular(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {recentChannels.length > 0 && (
            <section className="content-section">
              <div className="section-heading">
                <h2><History size={19} /> Recently Opened</h2>
              </div>

              <div className="channel-list">
                {recentChannels.map((item) => (
                  <button
                    className="channel-row"
                    key={item.id}
                    onClick={() => searchPopular(item.handle || item.id)}
                  >
                    <img src={item.thumbnail} alt="" />
                    <span>{item.title}</span>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
            </section>
          )}

          {savedChannels.length > 0 && (
            <section className="content-section">
              <div className="section-heading">
                <h2><BookmarkCheck size={19} /> Saved Channels</h2>
              </div>

              <div className="channel-list">
                {savedChannels.map((item) => (
                  <button
                    className="channel-row"
                    key={item.id}
                    onClick={() => searchPopular(item.handle || item.id)}
                  >
                    <img src={item.thumbnail} alt="" />
                    <span>{item.title}</span>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>
      ) : (
        <main className="dashboard-screen">
          {channel && (
            <>
              <div className="dashboard-heading">
                <button
                  className="back-btn"
                  onClick={() => setScreen("home")}
                >
                  <Home size={17} /> Home
                </button>

                <span className="live-indicator">
                  <span className="live-dot" /> TRACKING
                </span>
              </div>

              <section className="channel-profile">
                <img
                  src={channel.thumbnail}
                  alt={channel.title}
                  className="channel-avatar"
                />

                <div className="channel-info">
                  <h1>{dashboardTitle}</h1>
                  <p>{channel.customUrl || channel.id}</p>
                  <span>Last checked: {formatTime(lastChecked)}</span>
                </div>

                <button className="icon-btn" onClick={toggleSave}>
                  {isSaved
                    ? <BookmarkCheck size={20} />
                    : <Bookmark size={20} />}
                </button>
              </section>

              <section className="main-stat-card">
                <span className="stat-label">
                  <Users size={16} /> PUBLIC SUBSCRIBERS
                </span>

                <div className="main-number">
                  {formatNumber(subscriberCount)}
                </div>

                <div className="live-number-row">
                  <span className="live-dot" />
                  <span>Auto refresh every 60 seconds</span>
                </div>

                <div className="stat-footer">
                  <span>Channel subscribers</span>
                  <span>{formatCompact(subscriberCount)}</span>
                </div>
              </section>

              <section className="stats-grid">
                <div className="stat-card">
                  <div className="stat-card-heading">
                    <Eye size={18} />
                    <span>TOTAL VIEWS</span>
                  </div>
                  <h2>{formatNumber(viewCount)}</h2>
                  <small>{formatCompact(viewCount)} views</small>
                </div>

                <div className="stat-card">
                  <div className="stat-card-heading">
                    <Video size={18} />
                    <span>VIDEOS</span>
                  </div>
                  <h2>{formatNumber(videoCount)}</h2>
                  <small>Published videos</small>
                </div>

                <div className="stat-card">
                  <div className="stat-card-heading">
                    <TrendingUp size={18} />
                    <span>SUBSCRIBER CHANGE</span>
                  </div>
                  <h2>{subscriberGrowth >= 0 ? "+" : ""}
                    {formatNumber(subscriberGrowth)}
                  </h2>
                  <small>Based on saved history</small>
                </div>

                <div className="stat-card">
                  <div className="stat-card-heading">
                    <Activity size={18} />
                    <span>VIEW CHANGE</span>
                  </div>
                  <h2>{viewGrowth >= 0 ? "+" : ""}
                    {formatCompact(viewGrowth)}
                  </h2>
                  <small>Based on saved history</small>
                </div>
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <h2><Activity size={19} /> Live Number Clock</h2>
                  <span className="live-indicator">
                    <span className="live-dot" /> LIVE
                  </span>
                </div>

                <div className="clock-card">
                  <span>YOUR LOCAL TIME</span>
                  <h2>{formatTime(now)}</h2>
                  <p>{formatDate(now)}</p>
                </div>

                <p className="info-note">
                  Time updates every second. YouTube subscriber and view
                  counts refresh using the available YouTube API data;
                  they are not exact per-second live counts.
                </p>
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <h2><TrendingUp size={19} /> Subscriber History</h2>
                </div>

                <div className="range-tabs">
                  {["1D", "7D", "30D", "ALL"].map((range) => (
                    <button
                      key={range}
                      className={historyRange === range ? "active" : ""}
                      onClick={() => setHistoryRange(range)}
                    >
                      {range}
                    </button>
                  ))}
                </div>

                {filteredHistory.length > 0 ? (
                  <div className="history-list">
                    {filteredHistory.map((item, index) => (
                      <div className="history-row" key={item.id || index}>
                        <span>{formatDate(item.recorded_at)}</span>
                        <strong>{formatNumber(item.subscriber_count)}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <CalendarDays size={28} />
                    <p>No history available yet.</p>
                    <small>History appears as snapshots are saved.</small>
                  </div>
                )}
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <h2><Clock size={19} /> Recent Activity</h2>
                </div>

                {activity.length > 0 ? (
                  <div className="activity-list">
                    {activity.map((item) => (
                      <div className="activity-row" key={item.id}>
                        <span className="activity-dot" />
                        <div>
                          <strong>
                            {formatNumber(item.subscribers)} subscribers
                          </strong>
                          <small>{formatTime(item.time)}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-state">No recent activity.</p>
                )}
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <h2><GitCompareArrows size={19} /> Compare Channels</h2>
                </div>

                <form
                  className="search-box compare-search"
                  onSubmit={(event) => {
                    event.preventDefault();
                    loadComparison();
                  }}
                >
                  <input
                    value={compareValue}
                    onChange={(event) => setCompareValue(event.target.value)}
                    placeholder="Enter another channel"
                  />
                  <button type="submit" disabled={compareLoading}>
                    {compareLoading ? "Loading..." : "COMPARE"}
                  </button>
                </form>

                {compareChannel && (
                  <div className="comparison-card">
                    <h3>{compareChannel.title}</h3>
                    <p>
                      Subscribers: {formatNumber(compareChannel.subscriberCount)}
                    </p>
                    <p>
                      Views: {formatNumber(compareChannel.viewCount)}
                    </p>
                    <button
                      className="text-btn"
                      onClick={() => setCompareChannel(null)}
                    >
                      <X size={15} /> Remove comparison
                    </button>
                  </div>
                )}
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <h2>Channel Actions</h2>
                </div>

                <div className="action-buttons">
                  <button onClick={refreshChannel}>
                    <RefreshCw size={17} /> Refresh
                  </button>

                  <button onClick={toggleSave}>
                    {isSaved
                      ? <BookmarkCheck size={17} />
                      : <Bookmark size={17} />}
                    {isSaved ? "Saved" : "Save"}
                  </button>

                  <button
                    onClick={() => {
                      const url = `https://www.youtube.com/channel/${channel.id}`;
                      if (navigator.share) {
                        navigator.share({
                          title: channel.title,
                          url
                        }).catch(() => {});
                      } else {
                        navigator.clipboard?.writeText(url);
                      }
                    }}
                  >
                    <Share2 size={17} /> Share
                  </button>

                  <button
                    onClick={() => window.open(
                      `https://www.youtube.com/channel/${channel.id}`,
                      "_blank"
                    )}
                  >
                    <ExternalLink size={17} /> YouTube
                  </button>
                </div>
              </section>
            </>
          )}

          {!channel && (
            <div className="empty-state">
              <Youtube size={35} />
              <p>Search a channel from Home to view its dashboard.</p>
              <button onClick={() => setScreen("home")}>Go to Home</button>
            </div>
          )}
        </main>
      )}

      <nav className="bottom-nav">
        <button
          className={screen === "home" ? "active" : ""}
          onClick={() => setScreen("home")}
        >
          <Home size={19} />
          <span>Home</span>
        </button>

        <button
          className={screen === "dashboard" ? "active" : ""}
          onClick={() => setScreen("dashboard")}
          disabled={!channel}
        >
          <LayoutDashboard size={19} />
          <span>Dashboard</span>
        </button>
      </nav>

      <footer className="app-footer">
        <strong>SUBCOUNT</strong>
        <p>YouTube Channel Tracker</p>
        <small>Data provided by YouTube API.</small>
      </footer>
    </div>
  );
}
