import React, { useState, useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
import "./style.css";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  supabaseUrl &&
  supabaseKey &&
  !supabaseUrl.includes("YOUR-PROJECT") &&
  !supabaseKey.includes("YOUR_SUPABASE")
    ? createClient(supabaseUrl, supabaseKey)
    : null;

const moods = [
  { label: "🌙 Late-night thoughts", value: "Late-night thoughts" },
  { label: "♡ Healing", value: "Healing" },
  { label: "☀ Happy", value: "Happy" },
  { label: "✧ Hopeful", value: "Hopeful" },
  { label: "☁ Nostalgic", value: "Nostalgic" },
];

function MusicIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="music-icon"
      focusable="false"
    >
      <path d="M9 17V5l12-2v12" />
      <ellipse cx="6" cy="18" rx="3" ry="2.5" />
      <ellipse cx="18" cy="16" rx="3" ry="2.5" />
    </svg>
  );
}

function getSpotifyEmbedUrl(songUrl) {
  try {
    const parsedUrl = new URL(songUrl);
    const isSpotify =
      parsedUrl.hostname === "open.spotify.com" ||
      parsedUrl.hostname === "www.open.spotify.com";
    const match = parsedUrl.pathname.match(/^\/track\/([a-zA-Z0-9]+)\/?$/);

    if (isSpotify && match) {
      return `https://open.spotify.com/embed/track/${match[1]}?utm_source=generator`;
    }
  } catch {
    // If the link is invalid or not a Spotify track, use the regular link button.
  }

  return null;
}

export default function App() {
  const [page, setPage] = useState(() =>
    window.location.pathname === "/receive" &&
    sessionStorage.getItem("dns-submitted") === "yes"
      ? "receive"
      : "leave"
  );
  const [songName, setSongName] = useState("");
  const [artist, setArtist] = useState("");
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [mood, setMood] = useState("Late-night thoughts");
  const [currentSong, setCurrentSong] = useState(null);
  const [submittedSong, setSubmittedSong] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("dns-own-song") || "null");
    } catch {
      return null;
    }
  });
  const [songCount, setSongCount] = useState(0);
  const [loadingSong, setLoadingSong] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [receivedIds, setReceivedIds] = useState([]);
  const isConfigured = Boolean(supabase);

  function navigate(nextPage) {
    const path = nextPage === "receive" ? "/receive" : "/";
    window.history.pushState({}, "", path);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  useEffect(() => {
    const onPop = () => {
      if (
        window.location.pathname === "/receive" &&
        sessionStorage.getItem("dns-submitted") !== "yes"
      ) {
        window.history.replaceState({}, "", "/");
        setPage("leave");
      } else {
        setPage(window.location.pathname === "/receive" ? "receive" : "leave");
      }
    };

    window.addEventListener("popstate", onPop);

    if (
      window.location.pathname === "/receive" &&
      sessionStorage.getItem("dns-submitted") !== "yes"
    ) {
      window.history.replaceState({}, "", "/");
    }

    refreshCount();
    return () => window.removeEventListener("popstate", onPop);
    // refreshCount is intentionally called once when the page mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function refreshCount() {
    if (!supabase) return;
    const { count, error } = await supabase
      .from("songs")
      .select("*", { count: "exact", head: true });

    if (!error && typeof count === "number") setSongCount(count);
  }

  async function findSong(excludedIds = []) {
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("get_random_song", {
      excluded_song_ids: excludedIds,
    });

    if (error) {
      console.error("Find song error:", error);
      return null;
    }
    return data?.[0] || null;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!supabase) {
      setNotice({
        type: "error",
        text: "Supabase is not connected. Check the .env file.",
      });
      return;
    }

    let parsed;
    try {
      parsed = new URL(link.trim());
      if (!["https:", "http:"].includes(parsed.protocol)) throw new Error();
    } catch {
      setNotice({
        type: "error",
        text: "Please enter a valid song link beginning with https://.",
      });
      return;
    }

    setSaving(true);
    setNotice({ type: "", text: "" });

    try {
      const { data: saved, error } = await supabase
        .from("songs")
        .insert({
          song_name: songName.trim(),
          artist: artist.trim() || null,
          song_url: parsed.href,
          mood,
          note: message.trim() || null,
        })
        .select("id")
        .single();

      if (error) {
        console.error(error);
        setNotice({
          type: "error",
          text: "Your song wasn't saved. Check Supabase permissions and try again.",
        });
        return;
      }

      const ownSong = {
        id: saved.id,
        song_name: songName.trim(),
        artist: artist.trim(),
        mood,
      };

      setSubmittedSong(ownSong);
      sessionStorage.setItem("dns-own-song", JSON.stringify(ownSong));
      sessionStorage.setItem("dns-submitted", "yes");

      setSongName("");
      setArtist("");
      setLink("");
      setMessage("");
      setMood("Late-night thoughts");

      const previous = await findSong([saved.id, ...receivedIds]);

      if (previous) {
        setCurrentSong(previous);
        setReceivedIds((old) => [...old, previous.id]);
        setNotice({
          type: "success",
          text: "Your song was passed on — and here's one from another visitor. ♡",
        });
      } else {
        setCurrentSong(null);
        setNotice({
          type: "info",
          text: "Your song is saved! No other visitor's song is available yet. Check back when someone shares one. ♡",
        });
      }

      await refreshCount();
      navigate("receive");
    } catch (error) {
      console.error(error);
      setNotice({
        type: "error",
        text: "Something went wrong. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleFindAnother() {
    if (loadingSong) return;

    setLoadingSong(true);
    setNotice({ type: "", text: "" });

    try {
      const next = await findSong([
        ...(submittedSong?.id ? [submittedSong.id] : []),
        ...receivedIds,
        ...(currentSong?.id ? [currentSong.id] : []),
      ]);

      if (next) {
        setCurrentSong(next);
        setReceivedIds((old) => [...old, next.id]);
        setNotice({
          type: "success",
          text: "A little song from another stranger, just for you. ♡",
        });
      } else {
        setNotice({
          type: "info",
          text: "No other songs are available yet. Come back after another visitor shares one. ♡",
        });
      }
    } catch (error) {
      console.error(error);
      setNotice({
        type: "error",
        text: "We couldn't find a song just now. Please try again.",
      });
    } finally {
      setLoadingSong(false);
    }
  }

  return (
    <div className="app-shell">
      <nav className="topbar" aria-label="Main navigation">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            if (page === "receive") {
              setNotice({
                type: "info",
                text: "Your song has already been submitted in this visit. ♡",
              });
            } else {
              navigate("leave");
            }
          }}
        >
          dear, next <span>song.</span>
        </a>
        <div className="top-note">
          a little music, from one stranger to another ♡
        </div>
      </nav>

      <main>
        <header className="hero">
          <div className="eyebrow">A TINY CORNER OF THE INTERNET</div>
          <h1>
            {page === "leave" ? (
              <>
                Give a song.
                <br />
                <em>Take a song.</em>
              </>
            ) : (
              <>
                Someone left you
                <br />
                <em>a song.</em>
              </>
            )}
          </h1>
          <p>
            {page === "leave"
              ? "Share meaningful music with strangers. Leave a song that carries a feeling, discover songs from others, and connect through music."
              : "You may never meet them. But for a few minutes, you can feel what they felt."}
          </p>
        </header>

        {page === "leave" && (
          <section className="how-it-works" aria-labelledby="how-title">
            <h2 id="how-title">How Dear Next Song Works</h2>
            <p className="how-intro">
              Share meaningful songs with strangers and discover music through
              feelings, memories, and melodies.
            </p>
            <div className="steps-grid">
              <article className="step-card">
                <span className="step-number">01</span>
                <h3>Share a song</h3>
                <p>Choose a song that captures a feeling or a special moment.</p>
              </article>
              <article className="step-card">
                <span className="step-number">02</span>
                <h3>Discover music</h3>
                <p>Explore songs shared by other people and find music you love.</p>
              </article>
              <article className="step-card">
                <span className="step-number">03</span>
                <h3>Connect through music</h3>
                <p>Experience the emotions and stories behind the songs.</p>
              </article>
            </div>
          </section>
        )}

        {!isConfigured && (
          <div className="setup-banner">
            <strong>One small setup step left.</strong>
            <span>Check your .env file and Supabase connection.</span>
          </div>
        )}

        {page === "leave" ? (
          <section className="panel form-panel">
            <div className="section-kicker">PASS A FEELING ON</div>
            <h2>Leave a song behind</h2>
            <p className="description">
              It could be your favourite, a memory, or something you think a
              stranger needs to hear.
            </p>

            <form onSubmit={handleSubmit}>
              <label htmlFor="songName">
                Song name <span className="required">*</span>
              </label>
              <input
                id="songName"
                value={songName}
                onChange={(event) => setSongName(event.target.value)}
                required
                maxLength={100}
                placeholder="e.g. Iktara"
              />

              <label htmlFor="artist">
                Artist <span className="optional">(optional)</span>
              </label>
              <input
                id="artist"
                value={artist}
                onChange={(event) => setArtist(event.target.value)}
                maxLength={100}
                placeholder="Who sings it?"
              />

              <label htmlFor="songLink">
                Song link <span className="required">*</span>
              </label>
              <input
                id="songLink"
                type="url"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                required
                placeholder="https://open.spotify.com/..."
              />

              <fieldset className="mood-fieldset">
                <legend>What feeling does it carry?</legend>
                <div className="moods">
                  {moods.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={mood === item.value}
                      className={`mood-chip ${
                        mood === item.value ? "selected" : ""
                      }`}
                      onClick={() => {
                        setMood(item.value);
                        setNotice({ type: "", text: "" });
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label htmlFor="note">
                A note for the next visitor{" "}
                <span className="optional">(optional)</span>
              </label>
              <textarea
                id="note"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={240}
                rows={3}
                placeholder="I hope this finds you at the right time..."
              />
              <div className="char-count">{message.length}/240</div>

              <button
                className="primary-button full-button submit-button"
                disabled={saving}
                type="submit"
              >
                {saving ? (
                  <>
                    <span className="button-spinner" aria-hidden="true" />
                    Saving your song...
                  </>
                ) : (
                  <>Leave My Song <span aria-hidden="true">♡</span></>
                )}
              </button>
            </form>
          </section>
        ) : (
          <section className="panel mystery-panel">
            <div className="section-kicker light">A LITTLE SOMETHING FOR YOU</div>
            <h2>Your mystery song</h2>
            <p className="description light-description">
              A song left by someone who passed through before you.
            </p>

            {currentSong ? (
              <div className="song-result">
                <div className="album-art" aria-hidden="true">
                  <span className="album-art-orbit orbit-one" />
                  <span className="album-art-orbit orbit-two" />
                  <MusicIcon />
                  <span className="album-art-sparkle sparkle-one">✦</span>
                  <span className="album-art-sparkle sparkle-two">✧</span>
                </div>
                <div className="song-label">A SONG FROM A STRANGER</div>
                <h3>{currentSong.song_name}</h3>
                <p className="artist-line">
                  {currentSong.artist || "An anonymous music lover"}
                </p>
                {currentSong.mood && (
                  <span className="received-mood">{currentSong.mood}</span>
                )}
                <blockquote>
                  {currentSong.note ||
                    "No note this time. Just a song, sent your way."}
                </blockquote>
                {getSpotifyEmbedUrl(currentSong.song_url) ? (
                  <div className="spotify-player-wrap">
                    <div className="spotify-player-label">LISTEN HERE</div>
                    <iframe
                      className="spotify-player"
                      src={getSpotifyEmbedUrl(currentSong.song_url)}
                      title={`Play ${currentSong.song_name} on Spotify`}
                      width="100%"
                      height="152"
                      frameBorder="0"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      loading="lazy"
                    />
                    <a
                      className="spotify-open-link"
                      href={currentSong.song_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open in Spotify ↗
                    </a>
                  </div>
                ) : (
                  <a
                    className="primary-button listen-button"
                    href={currentSong.song_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MusicIcon />
                    Listen to this song <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="waiting-state">
                <div className="album-art" aria-hidden="true">
                  <span className="album-art-orbit orbit-one" />
                  <span className="album-art-orbit orbit-two" />
                  <MusicIcon />
                  <span className="album-art-sparkle sparkle-one">✦</span>
                  <span className="album-art-sparkle sparkle-two">✧</span>
                </div>
                <h3>No song waiting just yet</h3>
                <p>
                  Your song is saved. When another visitor shares a song, you
                  can discover theirs here. ♡
                </p>
              </div>
            )}

            <button
              className="primary-button discover-button"
              onClick={handleFindAnother}
              disabled={loadingSong}
              type="button"
            >
              {loadingSong ? "Finding a song..." : "Discover Another Song ↗"}
            </button>

            <div className="panel-footer">
              <span>
                Your song: {submittedSong?.song_name || "submitted ♡"}
              </span>
              <span>{songCount} shared</span>
            </div>
          </section>
        )}

        {notice.text && (
          <div className={`notice ${notice.type}`} role="status" aria-live="polite">
            {notice.text}
          </div>
        )}

        <p className="privacy-note">
          No accounts. No public profiles. Just music passed between strangers.
          Please don't include personal details in your notes.
        </p>
      </main>

      <footer>made for the songs we don't know we need yet ♡</footer>
    </div>
  );
}
