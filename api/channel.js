
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: "YouTube API key is missing." });
  }

  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: "Supabase environment variables are missing."
    });
  }

  const dbHeaders = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    "Content-Type": "application/json"
  };

  try {
    // GET SAVED HISTORY
    if (req.query.history === "1") {
      const channelId = String(req.query.channelId || "").trim();

      if (!channelId) {
        return res.status(400).json({
          error: "Channel ID is required."
        });
      }

      const params = new URLSearchParams({
        select: "subscriber_count,recorded_at",
        channel_id: `eq.${channelId}`,
        order: "recorded_at.asc",
        limit: "500"
      });

      const response = await fetch(
        `${supabaseUrl}/rest/v1/subscriber_history?${params}`,
        { headers: dbHeaders }
      );

      const rows = await response.json();

      if (!response.ok) {
        return res.status(500).json({
          error: "Supabase history error",
          details: rows
        });
      }

      return res.status(200).json({ history: rows });
    }

    // READ CHANNEL INPUT
    const raw = String(req.query.handle || "").trim();

    if (!raw) {
      return res.status(400).json({
        error: "Enter a YouTube handle, channel ID or URL."
      });
    }

    let value = raw;
    let searchType = "handle";

    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      const parts = url.pathname.split("/").filter(Boolean);

      if (parts[0]?.startsWith("@")) {
        value = parts[0].slice(1);
      } else if (parts[0] === "channel" && parts[1]) {
        value = parts[1];
        searchType = "id";
      } else if (parts[0] === "user" && parts[1]) {
        value = parts[1];
        searchType = "username";
      } else {
        return res.status(400).json({
          error: "Unsupported YouTube URL."
        });
      }
    } else {
      value = value.replace(/^@/, "");

      if (value.startsWith("UC")) {
        searchType = "id";
      }
    }

    const params = new URLSearchParams({
      part: "snippet,statistics",
      key: apiKey
    });

    if (searchType === "id") {
      params.set("id", value);
    } else if (searchType === "username") {
      params.set("forUsername", value);
    } else {
      params.set("forHandle", value);
    }

    const ytResponse = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?${params}`
    );

    const ytData = await ytResponse.json();

    if (!ytResponse.ok) {
      return res.status(ytResponse.status).json({
        error: ytData?.error?.message || "YouTube API request failed."
      });
    }

    const channel = ytData.items?.[0];

    if (!channel) {
      return res.status(404).json({
        error: "Channel not found."
      });
    }

    const result = {
      id: channel.id,
      title: channel.snippet?.title || "YouTube Channel",
      handle: channel.snippet?.customUrl || "",
      description: channel.snippet?.description || "",
      thumbnail:
        channel.snippet?.thumbnails?.high?.url ||
        channel.snippet?.thumbnails?.medium?.url ||
        channel.snippet?.thumbnails?.default?.url ||
        "",
      subscribers: channel.statistics?.subscriberCount ?? null,
      hiddenSubscribers:
        channel.statistics?.hiddenSubscriberCount ?? false,
      views: channel.statistics?.viewCount ?? "0",
      videos: channel.statistics?.videoCount ?? "0"
    };

    // SAVE SUBSCRIBER HISTORY
    if (result.subscribers !== null && !result.hiddenSubscribers) {
      const latestParams = new URLSearchParams({
        select: "subscriber_count,recorded_at",
        channel_id: `eq.${result.id}`,
        order: "recorded_at.desc",
        limit: "1"
      });

      const latestResponse = await fetch(
        `${supabaseUrl}/rest/v1/subscriber_history?${latestParams}`,
        { headers: dbHeaders }
      );

      const latestRows = await latestResponse.json();

      if (!latestResponse.ok) {
        return res.status(500).json({
          error: "Could not check previous subscriber history.",
          details: latestRows
        });
      }

      const latestSnapshot = latestRows[0];
      const previousCount = latestSnapshot?.subscriber_count;
      const lastRecordedAt = latestSnapshot?.recorded_at;

      const countChanged =
        previousCount === undefined ||
        Number(previousCount) !== Number(result.subscribers);

      const oneDayPassed =
        !lastRecordedAt ||
        Date.now() - new Date(lastRecordedAt).getTime() >=
          24 * 60 * 60 * 1000;

      // Save first snapshot, changed count, or daily snapshot
      if (countChanged || oneDayPassed) {
        const saveResponse = await fetch(
          `${supabaseUrl}/rest/v1/subscriber_history`,
          {
            method: "POST",
            headers: {
              ...dbHeaders,
              Prefer: "return=representation"
            },
            body: JSON.stringify({
              channel_id: result.id,
              channel_title: result.title,
              subscriber_count: Number(result.subscribers),
              total_views: Number(result.views),
              total_videos: Number(result.videos)
            })
          }
        );

        const saveData = await saveResponse.json();

        if (!saveResponse.ok) {
          return res.status(500).json({
            error: "Could not save subscriber history.",
            details: saveData
          });
        }
      }
    }

    return res.status(200).json(result);

  } catch (error) {
    return res.status(500).json({
      error: "Server error.",
      details: error.message
    });
  }
}


