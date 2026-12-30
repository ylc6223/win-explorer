import { useEffect, useRef, useState } from "react";
import { type Frame, type Scenario, cases, experiment } from "../core-lab/scenarios";
import "./core-lab.css";

export function CoreLabPage() {
  const [item, choose] = useState<Scenario>(cases[0]);
  const [rev, reset] = useState(0);
  return (
    <div className="corelab">
      <div>
        <header>
          <div>
            <small>WIN EXPLORER　 /　 CORE</small>
            <h1>文件操作实验室</h1>
          </div>
          <span>独立内存数据 · 不连接后端</span>
        </header>
        <div className="labgrid">
          <nav aria-label="实验场景">
            {cases.map((c) => (
              <button type="button" key={c[0]} aria-pressed={item === c} onClick={() => choose(c)}>
                <b>{c[0]}</b>
                {c[1]}
              </button>
            ))}
            <button type="button" onClick={() => reset((n) => n + 1)}>
              重置实验
            </button>
          </nav>
          <Trial key={item[0] + rev} item={item} />
        </div>
      </div>
    </div>
  );
}
function outcome(frame?: Frame) {
  return frame?.pass === undefined ? (frame ? "进行中" : "未运行") : frame.pass ? "通过" : "未通过";
}
function Trial({ item }: { item: Scenario }) {
  const [delay, setDelay] = useState(0);
  const [control, toggle] = useState(false);
  const [logs, setLogs] = useState<Record<string, Frame[]>>({});
  const [index, select] = useState(-1);
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const active = useRef<ReturnType<typeof experiment> | null>(null);
  useEffect(
    () => () => {
      void active.current?.close();
      active.current = null;
    },
    []
  );
  const mode = control ? "control" : "main";
  const frames = logs[mode] ?? [];
  const last = frames.at(-1);
  const shown = frames[index] ?? last;
  async function advance(all: boolean, reject = false) {
    lock(true);
    warn("");
    const run = active.current ?? experiment(item, control, delay);
    active.current = run;
    const history = last?.pass === undefined ? [...frames] : [];
    if (reject) run.fail();
    try {
      do {
        const result = await run.iterator.next();
        if (result.done || active.current !== run) break;
        history.push(result.value);
        setLogs((prev) => ({ ...prev, [mode]: [...history] }));
        select(-1);
        if (result.value.interrupted) {
          await run.iterator.next();
          break;
        }
        if (result.value.pass !== undefined) {
          await run.close();
          active.current = null;
          break;
        }
      } while (all);
    } catch (e) {
      warn(String(e));
      await run.close();
      active.current = null;
    } finally {
      lock(false);
    }
  }
  function change(next: boolean) {
    if (next === control) return;
    void active.current?.close();
    active.current = null;
    if (last?.pass === undefined) setLogs((prev) => ({ ...prev, [mode]: [] }));
    toggle(next);
    select(-1);
    warn("");
  }
  const state = shown?.state;
  const root = "packages/core/src/";
  const path = root + (item[0] === "C03" ? "" : "core/store/") + item[3].split(" ")[0];
  return (
    <section>
      <h2>{item[1]}</h2>
      <p>预期行为　{item[2]}</p>
      <div className="labpair">
        {[false, true].map((flag) => {
          const end = logs[flag ? "control" : "main"]?.at(-1);
          return (
            <button
              type="button"
              key={String(flag)}
              disabled={busy}
              aria-pressed={control === flag}
              onClick={() => change(flag)}
            >
              <strong>{flag ? "对照组" : "复现组"}</strong>
              <span data-pass={end?.pass}>
                {control === flag && error ? "已中断" : outcome(end)}
              </span>
              <br />
              {flag ? item[4] : item[5]}
            </button>
          );
        })}
      </div>
      {item[0] === "C03" && (
        <label>
          放行后延迟　
          <input
            type="range"
            min="0"
            max="3000"
            step="250"
            value={delay}
            disabled={busy || !!active.current}
            onChange={(e) => setDelay(Number(e.target.value))}
          />{" "}
          {delay} ms
        </label>
      )}
      <div className="labtools">
        <button type="button" disabled={busy || !!error} onClick={() => advance(true)}>
          {last?.pass !== undefined ? "重新运行" : last ? "运行至结束" : "运行本组"}
        </button>
        <button
          type="button"
          disabled={busy || !!error || last?.pass !== undefined}
          onClick={() => advance(false)}
        >
          {item[0] === "C03" && last?.state.pending.length && (control || frames.length === 3)
            ? "允许新建返回"
            : "下一步"}
        </button>
        {item[0] === "C03" && state?.pending.length && index === -1 && !error ? (
          <button type="button" disabled={busy} onClick={() => advance(true, true)}>
            模拟创建失败
          </button>
        ) : null}
      </div>
      {error && <p role="alert">实验中断 · {error}，请重置实验。</p>}
      <article>
        <h3>操作记录</h3>
        {!frames.length && <p>点击「下一步」逐步执行，或一次运行本组。切换组别可比较结果。</p>}
        {frames.map((f, i) => (
          <button
            key={f.label}
            type="button"
            aria-pressed={shown === f}
            onClick={() => select(i === frames.length - 1 ? -1 : i)}
          >
            {i + 1}　{f.label}
          </button>
        ))}
      </article>
      <div aria-live="polite">
        {state && shown && (
          <>
            <h3>
              第 {frames.indexOf(shown) + 1} 步 · {shown.label}
            </h3>
            <div className="labpair">
              <article>
                <h3>内存文件与内容</h3>
                {Object.entries(state.disk).map(([name, files]) => (
                  <div key={name}>
                    <b>数据源 {name}</b>
                    <pre>{JSON.stringify(files, null, 2)}</pre>
                  </div>
                ))}
              </article>
              <article>
                <h3>目录缓存与可见条目</h3>
                <p>
                  位置 {state.currentLocationId}　路径 {state.currentPath}
                </p>
                缓存条目<pre>{JSON.stringify(state.cache)}</pre>Core 可见条目
                <pre>{JSON.stringify(state.visible)}</pre>
              </article>
            </div>
            <article>
              <h3>Store 状态</h3>
              {Object.entries(state)
                .filter(
                  ([key]) =>
                    !["disk", "cache", "visible", "currentLocationId", "currentPath"].includes(key)
                )
                .map(([key, value]) => (
                  <div className="labrow" key={key}>
                    <code>{key}</code>
                    <code>{JSON.stringify(value)}</code>
                  </div>
                ))}
            </article>
          </>
        )}
      </div>
      <details>
        <summary>源码与独立复核命令</summary>
        <pre>
          {path} · {item[3].split(" · ")[1]}
          {"\n"}apps/playground/src/core-lab/scenarios.ts{"\n"}pnpm core:diagnose {item[0]}
        </pre>
      </details>
    </section>
  );
}
