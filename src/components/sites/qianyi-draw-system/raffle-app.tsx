"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";

type Prize = { id: string; name: string; quantity: number };
type SavedDraw = {
  id: string;
  name: string;
  entries: string;
  exclusions: string;
  prizes: Prize[];
};
type SourceMode = "sheet" | "manual" | "templates";
type DrawPhase = "ready" | "rolling" | "winner";

const STORAGE_KEY = "qianyi-draw-system-templates";
const assetRoot = "/sites/qianyi-draw-system";

function parseNames(text: string): string[] {
  return [...new Set(text.split(/[\n,，;；\t]+/).map((name) => name.trim()).filter(Boolean))];
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"' && quoted && text[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function toCsvUrl(rawUrl: string): string {
  const url = new URL(rawUrl);
  if (url.hostname === "docs.google.com" && url.pathname.includes("/spreadsheets/d/")) {
    const sheetId = url.pathname.split("/").filter(Boolean)[2];
    const gid = url.searchParams.get("gid") ?? "0";
    return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${encodeURIComponent(gid)}`;
  }
  return url.toString();
}

function newPrize(): Prize {
  return { id: crypto.randomUUID(), name: "", quantity: 1 };
}

function SectionLabel({ children }: { children: string }) {
  return <p className="section-label">{children}</p>;
}

function BrandHeader({ stage = false, onRestart, musicOn, setMusicOn, volume, setVolume }: {
  stage?: boolean;
  onRestart?: () => void;
  musicOn?: boolean;
  setMusicOn?: (enabled: boolean) => void;
  volume?: number;
  setVolume?: (value: number) => void;
}) {
  return (
    <header className={`brand-header${stage ? " brand-header-stage" : ""}`}>
      <div className="brand-lockup">
        <Image className="brand-logo" src={`${assetRoot}/teacher-ark-community-logo.png`} alt="教師方舟社團標誌" width={1200} height={1200} unoptimized />
        <div>
          <h1>台灣 EduAI 教師方舟：我們一起乘風破浪</h1>
          <p>社團抽獎系統</p>
        </div>
      </div>
      {stage ? (
        <div className="stage-tools">
          <label className="volume-control" htmlFor="bgm-volume">
            <span>音量</span>
            <input id="bgm-volume" type="range" min="0" max="100" value={volume ?? 18} onChange={(event) => setVolume?.(Number(event.target.value))} />
            <span className="volume-value">{volume ?? 18}%</span>
          </label>
          <button className="pill-button" type="button" onClick={() => setMusicOn?.(!musicOn)} aria-pressed={musicOn}>
            ♫ BGM {musicOn ? "開啟" : "關閉"}
          </button>
          <button className="pill-button" type="button" onClick={onRestart}>重新開始</button>
        </div>
      ) : (
        <span className="mode-pill">SETUP MODE</span>
      )}
    </header>
  );
}

export function RaffleApp() {
  const [sourceMode, setSourceMode] = useState<SourceMode>("sheet");
  const [sheetUrl, setSheetUrl] = useState("");
  const [entries, setEntries] = useState("");
  const [exclusions, setExclusions] = useState("");
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [templateName, setTemplateName] = useState("");
  const [templates, setTemplates] = useState<SavedDraw[]>([]);
  const [importMessage, setImportMessage] = useState("");
  const [drawMode, setDrawMode] = useState<"setup" | "stage" | "complete">("setup");
  const [currentPrizeIndex, setCurrentPrizeIndex] = useState(0);
  const [winners, setWinners] = useState<Record<string, string[]>>({});
  const [pendingWinner, setPendingWinner] = useState("");
  const [phase, setPhase] = useState<DrawPhase>("ready");
  const [musicOn, setMusicOn] = useState(false);
  const [volume, setVolume] = useState(18);
  const [draggedPrizeId, setDraggedPrizeId] = useState("");
  const [busy, setBusy] = useState(false);
  const drawTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) setTemplates(JSON.parse(saved) as SavedDraw[]);
      } catch {
        setTemplates([]);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => () => {
    if (drawTimer.current) clearTimeout(drawTimer.current);
  }, []);

  const participantNames = useMemo(() => parseNames(entries), [entries]);
  const excludedNames = useMemo(() => new Set(parseNames(exclusions).map((name) => name.toLocaleLowerCase())), [exclusions]);
  const allWinnerNames = useMemo(() => Object.values(winners).flat(), [winners]);
  const eligibleNames = useMemo(() => participantNames.filter((name) =>
    !excludedNames.has(name.toLocaleLowerCase()) && !allWinnerNames.includes(name) && name !== pendingWinner
  ), [participantNames, excludedNames, allWinnerNames, pendingWinner]);
  const validPrizes = useMemo(() => prizes.filter((prize) => prize.name.trim() && prize.quantity > 0), [prizes]);
  const currentPrize = validPrizes[currentPrizeIndex];
  const currentWinners = currentPrize ? winners[currentPrize.id] ?? [] : [];
  const mayStart = participantNames.some((name) => !excludedNames.has(name.toLocaleLowerCase())) && validPrizes.length > 0;
  const reelNames = participantNames.length ? participantNames : ["幸運降臨", "準備好了", "祝好運"];

  function saveTemplates(nextTemplates: SavedDraw[]) {
    setTemplates(nextTemplates);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTemplates));
    } catch {
      setImportMessage("無法儲存範本，請檢查瀏覽器儲存空間。");
    }
  }

  async function readSheet() {
    setBusy(true);
    setImportMessage("");
    try {
      const url = toCsvUrl(sheetUrl.trim());
      const response = await fetch(url);
      if (!response.ok) throw new Error("試算表連結無法讀取，請確認它已開放檢視並使用 CSV 網址。");
      const rows = parseCsv(await response.text());
      const firstColumn = rows.map((row) => row[0]?.trim() ?? "").filter(Boolean);
      const names = firstColumn[0] && /^(姓名|名字|name|參與者)$/i.test(firstColumn[0]) ? firstColumn.slice(1) : firstColumn;
      if (!names.length) throw new Error("試算表中找不到參與者姓名。");
      setEntries(names.join("\n"));
      setSourceMode("manual");
      setImportMessage(`已讀取 ${names.length} 位參與者。`);
    } catch (error) {
      setImportMessage(error instanceof Error ? error.message : "讀取失敗，請確認 CSV 網址。");
    } finally {
      setBusy(false);
    }
  }

  function saveTemplate() {
    const name = templateName.trim();
    if (!name || !entries.trim()) return;
    const next: SavedDraw = {
      id: crypto.randomUUID(),
      name,
      entries,
      exclusions,
      prizes: prizes.map((prize) => ({ ...prize })),
    };
    saveTemplates([next, ...templates]);
    setTemplateName("");
    setImportMessage(`已儲存「${name}」範本。`);
  }

  function loadTemplate(template: SavedDraw) {
    setEntries(template.entries);
    setExclusions(template.exclusions);
    setPrizes(template.prizes.map((prize) => ({ ...prize })));
    setSourceMode("manual");
    setImportMessage(`已載入「${template.name}」。`);
  }

  function movePrize(sourceId: string, targetId: string) {
    if (!sourceId || sourceId === targetId) return;
    setPrizes((current) => {
      const sourceIndex = current.findIndex((prize) => prize.id === sourceId);
      const targetIndex = current.findIndex((prize) => prize.id === targetId);
      if (sourceIndex < 0 || targetIndex < 0) return current;
      const next = [...current];
      const [item] = next.splice(sourceIndex, 1);
      next.splice(targetIndex, 0, item);
      return next;
    });
  }

  function enterStage() {
    if (!mayStart) return;
    if (drawTimer.current) clearTimeout(drawTimer.current);
    setWinners({});
    setPendingWinner("");
    setPhase("ready");
    setCurrentPrizeIndex(0);
    setDrawMode("stage");
    setMusicOn(false);
  }

  function restartSetup() {
    if (drawTimer.current) clearTimeout(drawTimer.current);
    setDrawMode("setup");
    setWinners({});
    setPendingWinner("");
    setPhase("ready");
    setCurrentPrizeIndex(0);
    setMusicOn(false);
  }

  function pullLever() {
    if (!currentPrize || phase !== "ready" || !eligibleNames.length) return;
    const candidates = [...eligibleNames];
    const selected = candidates[Math.floor(Math.random() * candidates.length)];
    setPhase("rolling");
    drawTimer.current = setTimeout(() => {
      setPendingWinner(selected);
      setPhase("winner");
    }, 2800);
  }

  function confirmPresence() {
    if (!currentPrize || !pendingWinner || phase !== "winner") return;
    const nextWinners = [...currentWinners, pendingWinner];
    setWinners((current) => ({ ...current, [currentPrize.id]: nextWinners }));
    setPendingWinner("");
    if (nextWinners.length >= currentPrize.quantity) {
      const nextIndex = currentPrizeIndex + 1;
      if (nextIndex >= validPrizes.length) {
        setDrawMode("complete");
      } else {
        setCurrentPrizeIndex(nextIndex);
        setPhase("ready");
      }
    } else {
      setPhase("ready");
    }
  }

  function redrawWinner() {
    if (!pendingWinner || !currentPrize) return;
    setPendingWinner("");
    setPhase("ready");
  }

  const drawCard = (
    <section className="setup-card">
      <div className="setup-intro">
        <SectionLabel>01 · CONFIGURE THE DRAW</SectionLabel>
        <h2>準備這一場幸運時刻</h2>
        <p>匯入參與名單、設定排除人員與獎項，完成後即可進入姓名拉霸抽獎舞台。</p>
      </div>

      <div className="source-tabs" role="tablist" aria-label="參與名單來源">
        <button className={sourceMode === "sheet" ? "source-tab active" : "source-tab"} type="button" role="tab" aria-selected={sourceMode === "sheet"} onClick={() => { setSourceMode("sheet"); setImportMessage(""); }}>Google 試算表</button>
        <button className={sourceMode === "manual" ? "source-tab active" : "source-tab"} type="button" role="tab" aria-selected={sourceMode === "manual"} onClick={() => { setSourceMode("manual"); setImportMessage(""); }}>手動貼上</button>
        <button className={sourceMode === "templates" ? "source-tab active" : "source-tab"} type="button" role="tab" aria-selected={sourceMode === "templates"} onClick={() => { setSourceMode("templates"); setImportMessage(""); }}>已儲存範本</button>
      </div>

      <div className="source-content">
        {sourceMode === "sheet" ? (
          <div className="sheet-source">
            <div className="sheet-row">
              <input aria-label="Google 試算表 CSV 網址" value={sheetUrl} onChange={(event) => setSheetUrl(event.target.value)} placeholder="貼上 .../pub?output=csv 格式的網址" inputMode="url" />
              <button className="button button-secondary" type="button" disabled={!sheetUrl.trim() || busy} onClick={readSheet}>{busy ? "讀取中…" : "讀取名單"}</button>
            </div>
            <div className="template-save-row">
              <input aria-label="範本名稱" value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="範本名稱" />
              <button className="button button-secondary" type="button" disabled={!templateName.trim() || !entries.trim()} onClick={saveTemplate}>儲存為範本</button>
            </div>
          </div>
        ) : sourceMode === "manual" ? (
          <div className="manual-source">
            <textarea aria-label="手動參與名單" value={entries} onChange={(event) => setEntries(event.target.value)} placeholder="一行一個名字，或用半形逗號「,」隔開" />
            <div className="template-save-row">
              <input aria-label="範本名稱" value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="範本名稱" />
              <button className="button button-secondary" type="button" disabled={!templateName.trim() || !entries.trim()} onClick={saveTemplate}>儲存為範本</button>
            </div>
          </div>
        ) : (
          <div className="saved-templates">
            {templates.length ? templates.map((template) => (
              <div className="saved-template" key={template.id}>
                <button className="template-load" type="button" onClick={() => loadTemplate(template)}>
                  <strong>{template.name}</strong><span>{parseNames(template.entries).length} 位參與者 · {template.prizes.length} 個獎項</span>
                </button>
                <button className="icon-button danger-icon" type="button" aria-label={`刪除${template.name}範本`} onClick={() => saveTemplates(templates.filter((item) => item.id !== template.id))}>×</button>
              </div>
            )) : <p className="empty-templates">尚未儲存範本。</p>}
          </div>
        )}
      </div>

      {importMessage && <p className="import-message" role="status">{importMessage}</p>}

      <div className="exclude-field">
        <label htmlFor="exclude-names">排除人員</label>
        <textarea id="exclude-names" value={exclusions} onChange={(event) => setExclusions(event.target.value)} placeholder="不參與抽獎的人名，一行一個或用逗號分隔（例如工作人員、講師）" />
      </div>

      <div className="prize-settings">
        <label className="prize-heading">獎項設定</label>
        <div className="prize-list">
          {prizes.map((prize, index) => (
            <div className="prize-row" key={prize.id} draggable onDragStart={() => setDraggedPrizeId(prize.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => { movePrize(draggedPrizeId, prize.id); setDraggedPrizeId(""); }} onDragEnd={() => setDraggedPrizeId("")}>
              <span className="drag-grip" title="拖曳排序" aria-label="拖曳以排序此獎項">⠿</span>
              <input aria-label="獎項名稱" value={prize.name} onChange={(event) => setPrizes((current) => current.map((item) => item.id === prize.id ? { ...item, name: event.target.value } : item))} placeholder="獎項名稱（例如：三獎）" />
              <div className="quantity-control"><span>名額</span><input aria-label="獎項名額" type="number" min="1" max={Math.max(1, participantNames.length)} value={prize.quantity} onChange={(event) => setPrizes((current) => current.map((item) => item.id === prize.id ? { ...item, quantity: Math.max(1, Number(event.target.value) || 1) } : item))} /></div>
              <button className="icon-button reorder-button" type="button" aria-label="上移" disabled={index === 0} onClick={() => movePrize(prize.id, prizes[index - 1]?.id ?? prize.id)}>↑</button>
              <button className="icon-button reorder-button" type="button" aria-label="下移" disabled={index === prizes.length - 1} onClick={() => movePrize(prize.id, prizes[index + 1]?.id ?? prize.id)}>↓</button>
              <button className="icon-button remove-prize" type="button" aria-label={`移除${prize.name || "獎項"}`} onClick={() => setPrizes((current) => current.filter((item) => item.id !== prize.id))}>移除</button>
            </div>
          ))}
        </div>
        <button className="button button-outline add-prize" type="button" onClick={() => setPrizes((current) => [...current, newPrize()])}>新增獎項</button>
      </div>

      <div className="eligible-summary"><span>可抽獎人數</span><strong>{participantNames.filter((name) => !excludedNames.has(name.toLocaleLowerCase())).length}</strong></div>
      <button className="button button-primary enter-stage" type="button" disabled={!mayStart} onClick={enterStage}>進入抽獎舞台</button>
    </section>
  );

  if (drawMode === "setup") {
    return (
      <main className="raffle-app setup-view">
        <Image className="ambient-ribbon" src={`${assetRoot}/raffle-award-ribbon.png`} alt="" aria-hidden="true" width={1214} height={1295} unoptimized />
        <div className="setup-shell">
          <BrandHeader />
          {drawCard}
        </div>
      </main>
    );
  }

  if (drawMode === "complete") {
    return (
      <main className="raffle-app stage-view complete-view">
        <BrandHeader stage onRestart={restartSetup} musicOn={musicOn} setMusicOn={setMusicOn} volume={volume} setVolume={setVolume} />
        <section className="completion-card">
          <SectionLabel>DRAW COMPLETE</SectionLabel>
          <div className="completion-medal">✦</div>
          <h2>抽獎結束！</h2>
          <p>幸運時刻已經揭曉，恭喜所有中獎老師。</p>
          <div className="completion-results">
            {validPrizes.map((prize) => (
              <div className="completion-result" key={prize.id}>
                <div className="completion-result-heading"><h3>{prize.name}</h3><span>{(winners[prize.id] ?? []).length} / {prize.quantity}</span></div>
                <ul>{(winners[prize.id] ?? []).map((winner, index) => <li key={`${winner}-${index}`}><span>{winner}</span><span className="present-mark">現場確認</span></li>)}</ul>
              </div>
            ))}
          </div>
          <button className="button button-primary completion-restart" type="button" onClick={restartSetup}>重新開始</button>
        </section>
      </main>
    );
  }

  return (
    <main className="raffle-app stage-view">
      <BrandHeader stage onRestart={restartSetup} musicOn={musicOn} setMusicOn={setMusicOn} volume={volume} setVolume={setVolume} />
      <section className="draw-status-bar">
        <div><span>目前抽獎獎項</span><strong>{phase === "winner" ? "等待現場領取確認" : `正在抽取：${currentPrize?.name ?? "獎項"} (${currentWinners.length} / ${currentPrize?.quantity ?? 0})`}</strong></div>
        <div className="remaining-count"><span>剩餘可抽人數</span><strong>{eligibleNames.length}</strong></div>
      </section>
      <div className="draw-layout">
        <section className={`machine-card${phase === "rolling" ? " is-rolling" : ""}${phase === "winner" ? " has-winner" : ""}`}>
          <div className="machine-caption"><SectionLabel>{`THE LUCKY MOMENT ${phase === "ready" ? "READY" : phase === "rolling" ? "ROLLING…" : "WINNER FOUND"}`}</SectionLabel><span className="machine-status">{phase === "ready" ? "READY" : phase === "rolling" ? "ROLLING" : "WINNER"}</span></div>
          <div className="machine-art">
            <Image className="slot-machine-image" src={`${assetRoot}/raffle-slot-machine.png`} alt="金色和深藍色的三軸拉霸機" width={1536} height={1024} unoptimized />
            <div className="reel-windows" aria-live="polite" aria-label={pendingWinner ? `中獎者：${pendingWinner}` : phase === "rolling" ? "姓名抽獎進行中" : "準備抽獎"}>
              {[0, 1, 2].map((reel) => (
                <div className="reel" key={reel}>
                  <div className="reel-strip">
                    {[0, 1, 2, 3, 4].map((offset) => {
                      const index = (reel + offset + (phase === "winner" ? 0 : 1)) % reelNames.length;
                      const label = phase === "winner" && offset === 2 ? pendingWinner : reelNames[index];
                      return <span className={offset === 2 ? "reel-center" : ""} key={`${reel}-${offset}`}>{phase === "rolling" && offset !== 2 ? reelNames[(index + offset * 2) % reelNames.length] : label}</span>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          {phase === "winner" ? (
            <div className="winner-action-row">
              <button className="button button-secondary redraw-button" type="button" onClick={redrawWinner}>重新抽出{pendingWinner}</button>
              <button className="button button-primary pull-button" type="button" onClick={confirmPresence}>點擊標記 · {pendingWinner} 已到場</button>
            </div>
          ) : (
            <button className="button button-primary pull-button" type="button" disabled={phase === "rolling" || eligibleNames.length === 0} onClick={pullLever}>{phase === "rolling" ? "拉霸轉動中…" : "拉下拉桿・抽出 1 位"}</button>
          )}
        </section>

        <aside className="winner-panel">
          <Image className="side-ornament" src={`${assetRoot}/raffle-side-ornament.png`} alt="" aria-hidden="true" width={1024} height={1536} unoptimized />
          <div className="winner-panel-heading">
            <div><SectionLabel>LIVE WINNERS</SectionLabel><h2>中獎名單</h2></div>
            <span>逐位揭曉</span>
          </div>
          {phase === "winner" && <p className="confirm-hint">尚有 1 位老師等待現場確認。請點擊姓名卡片上的「點擊標記」；全部確認後才會完成抽獎。</p>}
          <div className="winner-prize-list">
            {validPrizes.map((prize) => {
              const prizeWinners = winners[prize.id] ?? [];
              const active = currentPrize?.id === prize.id;
              return (
                <section className={`winner-prize${active ? " active-prize" : ""}`} key={prize.id}>
                  <div className="winner-prize-title"><h3>{prize.name}</h3><span>{prizeWinners.length} / {prize.quantity}</span></div>
                  {prizeWinners.length ? <ul>{prizeWinners.map((winner, index) => <li key={`${winner}-${index}`}><span>{winner}</span><span className="present-mark">現場確認</span></li>)}</ul> : <p className="no-winner">尚未抽出</p>}
                </section>
              );
            })}
          </div>
        </aside>
      </div>
    </main>
  );
}
