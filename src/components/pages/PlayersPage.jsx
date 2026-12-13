import { lazy, Suspense, useEffect, useState } from "react";
import { apiRequest } from "../../api/client";
import { useI18n } from "../../i18n/I18nProvider";

import AccountAvatar from "../AccountAvatar";

const SkinPreview3d = lazy(() => import("../SkinPreview3d"));
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function Standings({ data, offset, setOffset, filtered, sort }) {
  const { messages, localePath, locale } = useI18n();
  const copy = messages.players;
  const hours = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (
    <>
      <div className="panel mt-8 overflow-x-auto px-3 sm:px-6">
        <table className="w-full text-left text-sm tabular-nums sm:text-base">
          <caption className="sr-only">{sort === "playtime" ? copy.byPlaytime : copy.byAchievements}</caption>
          <thead className="text-xs text-fg-muted sm:text-sm">
            <tr>
              <th scope="col" className="py-4 pr-2">{copy.rank}</th>
              <th scope="col">{copy.player}</th>
              <th scope="col" aria-sort={sort === "playtime" ? "descending" : undefined} className="pl-2 text-right">{copy.hours}</th>
              <th scope="col" aria-sort={sort === "achievements" ? "descending" : undefined} className="pl-2 text-right">{copy.achievements}</th>
            </tr>
          </thead>
          <tbody>
            {data.players.map((player) => (
              <tr key={player.user_id} className="border-t border-white/10">
                <td className="pr-2 font-semibold text-fg-muted">{player.place}</td>
                <th scope="row" className="max-w-[8rem] break-words py-4 font-semibold sm:max-w-xs">
                  <a className="flex items-center gap-2 text-white underline decoration-white/25 underline-offset-4 hover:decoration-current" href={localePath(`/player?nickname=${encodeURIComponent(player.nickname)}`)}>
                    <AccountAvatar user={player} size={32} className="block h-8 w-8 shrink-0 overflow-hidden rounded" />
                    <span className="min-w-0">{player.nickname}</span>
                  </a>
                </th>
                <td className={`text-right ${sort === "playtime" ? "font-semibold text-white" : "text-fg-muted"}`}>{hours.format(player.playtime_seconds / 3600)}</td>
                <td className={`text-right ${sort === "achievements" ? "font-semibold text-white" : "text-fg-muted"}`}>{player.achievements}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.players.length && <p className="border-t border-white/10 py-6 text-fg-muted">{filtered ? copy.noMatches : copy.empty}</p>}
      </div>
      {(offset > 0 || data.has_more) && (
        <nav className="mt-4 flex justify-between" aria-label={messages.nav.leaderboard}>
          <button type="button" className="btn btn-soft" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 25))}>{copy.prev}</button>
          <button type="button" className="btn btn-soft" disabled={!data.has_more} onClick={() => setOffset(offset + data.players.length)}>{copy.next}</button>
        </nav>
      )}
    </>
  );
}

function PlayerDetails({ player }) {
  const { messages, locale } = useI18n();
  const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const copy = messages.players;
  const stats = [[copy.rank, player.place], [copy.achievements, player.achievements], [copy.hours, player.playtime_seconds / 3600]];
  return (
    <div className="mt-6 grid items-center gap-8 sm:grid-cols-2">
      <Suspense fallback={<div className="panel h-96" />}><SkinPreview3d user={player} /></Suspense>
      <dl>
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 border-b border-white/10 py-5">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="text-3xl font-semibold tabular-nums text-white">{numbers.format(value)}</dd>
          </div>
        ))}
      </dl>
      <section className="sm:col-span-2">
        <h2 className="text-2xl font-bold">{copy.achievements} В· {player.achievements}</h2>
        {!player.earned?.length && <p className="mt-4 text-fg-muted">{copy.noAchievements}</p>}
        <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {player.earned?.map(item => {
            const award = copy.awards?.[item.code] || item;
            return <li key={item.code} className="border-t border-white/10 py-4">
              <h3 className="font-semibold">{award.title}</h3>
              <p className="mt-1 text-sm text-fg-muted">{award.description}</p>
            </li>;
          })}
        </ul>
      </section>
    </div>
  );
}

export default function PlayersPage({ profile }) {
  const { messages, localePath } = useI18n();
  const copy = messages.players;
  const id = new URLSearchParams(window.location.search).get("id");
  const nickname = new URLSearchParams(window.location.search).get("nickname");
  const [sort, setSort] = useState("playtime");
  const [offset, setOffset] = useState(0);
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => { setOffset(0); setQuery(input.trim()); }, 300);
    return () => clearTimeout(timer);
  }, [input]);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const missing = profile && !nickname && !uuid.test(id);
  const lookup = nickname ? `/players?nickname=${encodeURIComponent(nickname)}` : `/players/${id}`;
  const path = profile ? lookup : `/leaderboard?${new URLSearchParams({ sort, offset, q: query })}`;
  useEffect(() => {
    if (missing) return;
    const controller = new AbortController();
    setResult(null);
    apiRequest(path, { skipAuth: true, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult({ path, data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ path, error: error.status || 500 }); });
    return () => controller.abort();
  }, [path, missing, attempt]);
  const current = result?.path === path ? result : null;
  const data = current?.data;
  useEffect(() => {
    if (profile && !nickname && data?.nickname) {
      window.history.replaceState(window.history.state, "", localePath(`/player?nickname=${encodeURIComponent(data.nickname)}`));
    }
  }, [profile, nickname, data, localePath]);
  const notFound = missing || (profile && current?.error === 404);
  return (
    <main className="mx-auto w-full max-w-[880px] px-4 pb-24 pt-12 md:px-6 md:pt-16">
      {profile && <a className="btn btn-soft btn-sm mb-5" href={localePath("/leaderboard")}>{messages.nav.leaderboard}</a>}
      <h1 className="page-title break-words">{profile ? data?.nickname || copy.profile : messages.nav.leaderboard}</h1>
      {!profile && <p className="mt-4 max-w-xl text-fg-muted">{copy.rules}</p>}
      {!profile && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="group" aria-label={messages.nav.leaderboard} className="inline-flex w-fit flex-wrap gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
            {[["playtime", copy.byPlaytime], ["achievements", copy.byAchievements]].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={sort === key}
                onClick={() => { setSort(key); setOffset(0); }}
                className={`rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${sort === key ? "bg-white text-black" : "text-fg-muted hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <input type="search" value={input} onChange={event => setInput(event.target.value)}
            maxLength={256} placeholder={copy.search} aria-label={copy.search}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-white sm:max-w-[16rem]" />
        </div>
      )}
      <div aria-live="polite">
        {notFound ? <p className="mt-8">{copy.missing}</p>
          : current?.error ? <div className="mt-8 space-y-3"><p>{copy.error}</p><button className="btn btn-soft" onClick={() => setAttempt(n => n + 1)}>{copy.retry}</button></div>
          : !data ? <p className="mt-8 text-fg-muted">вЂ¦</p>
          : profile ? <PlayerDetails player={data} />
          : <Standings filtered={Boolean(query)} data={data} offset={offset} setOffset={setOffset} sort={sort} />}
      </div>
    </main>
  );
}
