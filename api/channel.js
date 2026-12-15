export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "Server API key is missing. Add YOUTUBE_API_KEY in Vercel Environment Variables."
    });
  }

  const raw = String(req.query.handle || "").trim();
  if (!raw) {
    return res.status(400).json({ error: "Enter a YouTube channel handle." });
  }

  const value = raw.replace(/^@/, "");
  const params = new URLSearchParams({
    part: "snippet,statistics",
    key: apiKey
  });

  if (value.startsWith("UC")) {
    params.set("id", value);
  } else {
    params.set("forHandle", value);
  }

  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?${params.toString()}`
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
        error: "Channel not found. Check the @handle or channel ID."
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
      hiddenSubscribers: channel.statistics?.hiddenSubscriberCount ?? false,
      views: channel.statistics?.viewCount ?? "0",
      videos: channel.statistics?.videoCount ?? "0"
    });
  } catch {
    return res.status(500).json({
      error: "Unable to reach YouTube right now. Please try again."
    });
  }
}
