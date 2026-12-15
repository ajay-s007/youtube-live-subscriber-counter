
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "YOUTUBE_API_KEY is missing in Vercel Environment Variables."
    });
  }

  const raw = String(req.query.handle || "").trim();

  if (!raw) {
    return res.status(400).json({
      error: "Enter a YouTube handle, channel ID or URL."
    });
  }

  let value = raw;
  let searchType = "handle";

  try {
    // Support YouTube channel URLs
    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      const parts = url.pathname.split("/").filter(Boolean);

      if (parts[0]?.startsWith("@")) {
        value = parts[0].slice(1);
        searchType = "handle";
      } else if (parts[0] === "channel" && parts[1]) {
        value = parts[1];
        searchType = "id";
      } else if (parts[0] === "user" && parts[1]) {
        value = parts[1];
        searchType = "username";
      } else {
        return res.status(400).json({
          error: "Unsupported URL. Use a channel URL with @handle or /channel/ID."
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

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?${params}`
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || "YouTube API request failed."
      });
    }

    const channel = data.items?.[0];

    if (!channel) {
      return res.status(404).json({
        error: "Channel not found. Check the handle, ID or URL."
      });
    }

    return res.status(200).json({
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
    });
  } catch (error) {
    return res.status(500).json({
      error: "Unable to reach YouTube. Please try again."
    });
  }
}

