# Provider integration

## YouTube

Use official IFrame Player embeds. Validate IDs and construct canonical embed URLs. Playlist support uses the official playlist embed parameters. The IFrame viewport has minimum size requirements; test portrait layout and controls on real devices. Do not remove required branding or bypass ads, restrictions or user controls.

## TikTok

Use official TikTok Embed Player URLs for individual posts and supported playlists. A custom playlist supports up to 20 unique post IDs per documented player behavior. Profile embeds are profile cards, not a guaranteed API feed of every post. If the product needs a vertical feed, the admin should curate individual post URLs into `feed_items`.

## Playback events

The provider event surface differs. Normalize only events actually exposed by the provider:
- started
- paused
- progress snapshot (if available)
- ended
- unavailable/error

Do not promise exact playback position recovery for every provider.
