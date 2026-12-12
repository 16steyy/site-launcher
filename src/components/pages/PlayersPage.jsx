import { lazy, Suspense, useEffect, useState } from "react";
import { apiRequest } from "../../api/client";
import { useI18n } from "../../i18n/I18nProvider";

const SkinPreview3d = lazy(() => import("../SkinPreview3d"));
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function Standings({ data, offset, setOffset }) {
  const { messages, localePath, locale } = useI18n();
  const copy = messages.players;
  const hours = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return (
    <>
      <div className="panel mt-8 overflow-x-auto px-3 sm:px-6">
        <table className="w-full text-left text-sm tabular-nums sm:text-base">
          <caption className="sr-only">{messages.nav.leaderboard}</caption>
          <thead className="text-xs text-fg-muted sm:text-sm">
            <tr>
              <th scope="col" className="py-4 pr-2">{copy.rank}</th>
              <th scope="col">{copy.player}</th>
              <th scope="col" className="pl-2 text-right">{copy.achievements}</th>
              <th scope="col" className="pl-2 text-right">{copy.hours}</th>
            </tr>
          </thead>
          <tbody>
            {data.players.map((player) => (
              <tr key={player.user_id} className="border-t border-white/10">
                <td className="pr-2 font-semibold text-fg-muted">{player.place}</td>
                <th scope="row" className="max-w-[8rem] break-words py-4 font-semibold sm:max-w-xs">
                  <a className="text-white underline decoration-white/25 underline-offset-4 hover:decoration-current" href={localePath(`/player?id=${player.user_id}`)}>{player.nickname}</a>
                </th>
                <td className="text-right">{player.achievements}</td>
                <td className="text-right">{hours.format(player.playtime_seconds / 3600)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.players.length && <p className="border-t border-white/10 py-6 text-fg-muted">{copy.empty}</p>}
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
    </div>
  );
}

export default function PlayersPage({ profile }) {
  const { messages, localePath } = useI18n();
  const copy = messages.players;
  const id = new URLSearchParams(window.location.search).get("id");
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const missing = profile && !uuid.test(id);
  const path = profile ? `/players/${id}` : `/leaderboard?offset=${offset}`;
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
  const notFound = missing || (profile && current?.error === 404);
  return (
    <main className="mx-auto w-full max-w-[880px] px-4 pb-24 pt-12 md:px-6 md:pt-16">
      {profile && <a className="btn btn-soft btn-sm mb-5" href={localePath("/leaderboard")}>{messages.nav.leaderboard}</a>}
      <h1 className="page-title break-words">{profile ? data?.nickname || copy.profile : messages.nav.leaderboard}</h1>
      {!profile && <p className="mt-4 max-w-xl text-fg-muted">{copy.rules}</p>}
      <div aria-live="polite">
        {notFound ? <p className="mt-8">{copy.missing}</p>
          : current?.error ? <div className="mt-8 space-y-3"><p>{copy.error}</p><button className="btn btn-soft" onClick={() => setAttempt(n => n + 1)}>{copy.retry}</button></div>
          : !data ? <p className="mt-8 text-fg-muted">…</p>
          : profile ? <PlayerDetails player={data} />
          : <Standings data={data} offset={offset} setOffset={setOffset} />}
      </div>
    </main>
  );
}
