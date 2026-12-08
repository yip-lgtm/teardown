import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, Copy, Github, Layers3, Menu, Search, Wrench, X } from 'lucide-react';
import { chapters } from './catalog.js';
import './style.css';

const MechanismViewer = lazy(() => import('./MechanismViewer.jsx'));
const install = 'npx skills add elvarofficial/teardown -g -a claude-code';
const allTopics = chapters.flatMap(chapter => chapter.items.map(([name, detail], index) => ({
  id: `${chapter.id}-${index + 1}`,
  chapter: chapter.id,
  chapterTitle: chapter.title,
  number: index + 1,
  name,
  detail,
  namesOnly: chapter.namesOnly || false,
})));

function studyNotes(topic, profile) {
  const text = `${topic.name} ${topic.detail} ${topic.chapterTitle}`;
  if (topic.name === '蒸汽機車') return {
    principle: '火箱加熱鍋爐中的水，蒸汽進入汽缸推動活塞。活塞桿帶動曲柄與連桿，將往復運動轉為動輪旋轉，輪緣與鋼軌間的牽引力推動機車前進。',
    trace: '燃料燃燒 → 鍋爐產生蒸汽 → 汽缸推動活塞 → 曲柄連桿 → 動輪與鋼軌',
    question: '蒸汽壓力在哪個零件轉換成直線力？曲柄半徑如何影響行程？為什麼動輪需要連桿同步？',
    concepts: ['熱能轉機械功', '往復轉旋轉', '曲柄連桿', '輪軌牽引'],
    mathCourse: profile?.mathCourse,
  };
  if (profile) return {
    principle: profile.principle,
    trace: profile.energyPath,
    question: profile.studyQuestion,
    concepts: profile.learningObjectives,
    caveat: profile.caveat,
    designStatus: profile.designStatus,
    mathCourse: profile.mathCourse,
  };
  if (/引擎|蒸汽|渦輪|發電|風車|風機|水力|馬達|電動|燃料|泵|推進|噴射|旋翼|飛機|飛船|火箭/.test(text)) return {
    principle: '將能量來源轉換為可用的機械功，再透過軸、葉片或傳動件傳遞到輸出端。',
    trace: '能源輸入 → 能量轉換 → 旋轉／直線輸出 → 負載',
    question: '輸入能量如何轉換？哪個零件負責輸出？能量損失可能發生在哪裡？',
    concepts: ['能量轉換', '功率與效率', '轉速／扭矩'],
  };
  if (/船|潛水艇|纜車|鐵路|新幹線|車|運輸|軌道|自行車|帆船/.test(text)) return {
    principle: '把驅動力傳給交通載具，並由支撐、導向與穩定機構控制其運動。',
    trace: '動力來源 → 傳動系統 → 車輪／推進器 → 行進與轉向',
    question: '運動由哪裡驅動？載具如何保持方向與穩定？阻力會如何影響速度？',
    concepts: ['驅動與阻力', '傳動比', '穩定與導向'],
  };
  if (/機器人|機械臂|織布|加工|倉庫|生產|收割|推土|供給|自動化|裝釘|印碼|灑水/.test(text)) return {
    principle: '透過致動器、傳動機構與控制流程，將一個工作循環拆成可重複的動作。',
    trace: '指令／感測 → 致動器 → 連桿／導軌 → 工具端工作',
    question: '哪個部件產生動作？工具端的路徑如何受限？工作循環如何重複？',
    concepts: ['自由度', '致動器', '工作循環'],
  };
  if (/感測|測距|定位|地震|計步|記錄器|調速器|煞車|穩定|防搖|控制/.test(text)) return {
    principle: '感測器把物理變化轉成可讀訊號，控制機構再依訊號調整運動或輸出。',
    trace: '物理量 → 感測／量測 → 訊號 → 判斷與控制',
    question: '系統測量什麼物理量？感測結果如何影響後續動作？',
    concepts: ['感測與回授', '輸入／輸出', '控制精度'],
  };
  return {
    principle: '觀察輸入動作如何經由零件接觸、支點或傳動，把力與位移傳到工作端。',
    trace: '輸入力／位移 → 機構傳遞 → 輸出動作 → 工作負載',
    question: '哪個零件是支點或傳動件？輸入與輸出方向有何不同？摩擦會造成什麼影響？',
    concepts: ['力與力矩', '位移與速度', '摩擦與支承'],
  };
}

function MathCoursePanel({ course, topicId }) {
  const [selectedLevel, setSelectedLevel] = useState('小學');
  const level = course?.levels?.find(item => item.level === selectedLevel);
  return <section className="math-course" aria-label="數理公式與分級自學課程">
    <div className="math-course-title"><span className="lesson-index">04 / 數學與物理</span><span>{course ? `${course.equations.length} 個公式` : '載入題目課程…'}</span></div>
    {!course ? <p className="course-loading">正在載入 {topicId} 的公式與分級課程。</p> : <>
      <div className="equation-list">{course.equations.map((formula, index) => <details className="equation-card" key={`${formula.name}-${index}`} open={index === 0}>
        <summary><span>{formula.name}</span><code>{formula.equation}</code></summary>
        <div className="equation-body"><p className="equation-assumptions">{formula.assumptions}</p>
          <dl className="equation-vars">{formula.variables.map(variable => <div key={variable.symbol}><dt>{variable.symbol}</dt><dd>{variable.meaning} <i>({variable.unit})</i></dd></div>)}</dl>
          <div className="worked-example"><b>例題</b><p>{formula.workedExample.question}</p><ol>{formula.workedExample.steps.map((step, i) => <li key={i}>{step}</li>)}</ol><strong>{formula.workedExample.answer}</strong></div>
        </div>
      </details>)}</div>
      <div className="course-levels"><div className="course-level-heading"><span className="lesson-index">05 / 六級自學路徑</span><span>依先備知識選讀</span></div>
        <div className="level-tabs" role="tablist" aria-label="課程程度">{course.levels.map(item => <button key={item.level} role="tab" aria-selected={selectedLevel === item.level} className={selectedLevel === item.level ? 'active' : ''} onClick={() => setSelectedLevel(item.level)}>{item.level}</button>)}</div>
        {level && <article className="level-card"><h4>{level.level}程度 · {level.objective}</h4><p><b>先備：</b>{level.prerequisites}</p><p>{level.lesson}</p><p><b>動手做：</b>{level.activity}</p><p><b>自我挑戰：</b>{level.challenge}</p></article>}
        <p className="course-note">課程由直觀觀察逐步深入數學模型與研究方法；博士級為延伸探索，不是修課門檻。所有公式皆為教學模型，使用前請閱讀適用假設。</p>
      </div>
    </>}
  </section>;
}

function App() {
  const [query, setQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState(0);
  const [topicId, setTopicId] = useState(allTopics[0].id);
  const [profiles, setProfiles] = useState({});
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const topic = allTopics.find(item => item.id === topicId) || allTopics[0];
  const chapter = chapters.find(item => item.id === topic.chapter);
  useEffect(() => {
    if (profiles[topic.id]) return undefined;
    let active = true;
    fetch(`/model-specs/${topic.id}.json`)
      .then(response => { if (!response.ok) throw new Error(`Profile ${topic.id} not found`); return response.json(); })
      .then(data => { if (active) setProfiles(current => ({ ...current, [topic.id]: data })); })
      .catch(() => {});
    return () => { active = false; };
  }, [topic.id, profiles]);
  const profile = profiles[topic.id];
  const notes = studyNotes(topic, profile);
  const flowSteps = Array.isArray(notes.trace) ? notes.trace : notes.trace.split(' → ');
  const filteredTopics = useMemo(() => allTopics.filter(item => (chapterFilter === 0 || item.chapter === chapterFilter) && `${item.chapterTitle} ${item.name} ${item.detail} ${item.chapter}-${item.number}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [query, chapterFilter]);
  const chooseChapter = id => {
    setChapterFilter(id);
    if (id !== 0) setTopicId(allTopics.find(item => item.chapter === id)?.id || allTopics[0].id);
  };
  const copyInstall = async () => { try { await navigator.clipboard.writeText(install); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { document.querySelector('#install-cmd')?.select(); } };
  const copyPrompt = async () => { const prompt = `請為「${topic.name}」建立一個可拆解的 3D 機械模擬器，說明${topic.detail || '其構造與運作原理'}，並逐步介紹主要零件。`; try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} };
  return <>
    <header className="topbar"><a className="brand" href="#top"><span className="brand-icon"><i/><i/><i/></span><span>TEARDOWN<span className="brand-dot">.</span></span><span className="brand-sub">MECHANICAL ATLAS</span></a><nav className={menu ? 'nav open' : 'nav'}><a href="#simulator">3D 模擬器</a><a href="#catalog">章節目錄</a><a href="#study">自學路徑</a><a className="github-link" href="https://github.com/elvarofficial/teardown" target="_blank" rel="noreferrer">原始碼 <ArrowUpRight size={14}/></a></nav><button className="menu-btn" onClick={()=>setMenu(!menu)} aria-label="開啟導覽選單">{menu?<X/>:<Menu/>}</button></header>
    <main id="top">
      <section className="learn-hero"><div className="learn-hero-copy"><div className="eyebrow"><span className="live-dot"/> OPEN MECHANICAL LEARNING ATLAS <span className="eyebrow-divider"/> 10 CHAPTERS</div><h1>機械工程，<br/><span>從拆解開始。</span></h1><p>選一個你感興趣的機械，旋轉、拆開、追蹤它的動力路徑。從日常用品到交通工具，用專屬 3D 機構示意與動作循環學習機械原理。</p><div className="learn-hero-actions"><a className="btn-primary" href="#simulator">開啟 3D 模擬器 <ArrowRight size={16}/></a><a className="text-link" href="#catalog">瀏覽 10 章目錄 <ArrowDown size={15}/></a></div><div className="hero-chapter-count"><strong>10</strong><span>章主題</span><b/><strong>151</strong><span>題專屬模型規格</span><b/><strong>08</strong><span>部件拆解／模型</span></div></div><div className="atlas-preview"><img src="/demos/bee.webp" alt="Teardown 官方機械蜂模擬器示範"/><div className="preview-frame"><span>OPEN MECHANICAL ATLAS</span><span>FIG. 01 — HB-7 ROBOTIC BEE</span></div><div className="preview-callout">動力如何<br/>傳到翅膀？</div></div><div className="learn-ticker"><span>OBSERVE&nbsp; / &nbsp;ROTATE&nbsp; / &nbsp;DISASSEMBLE&nbsp; / &nbsp;UNDERSTAND</span><span>OBSERVE&nbsp; / &nbsp;ROTATE&nbsp; / &nbsp;DISASSEMBLE&nbsp; / &nbsp;UNDERSTAND</span></div></section>
      <section className="simulator-section" id="simulator"><div className="section-wrap"><div className="section-kicker light"><span>01 / INTERACTIVE MODEL</span><span>選取題目，開始拆解</span></div><div className="simulator-heading"><div><span className="chapter-label">CHAPTER {String(topic.chapter).padStart(2,'0')} / {chapter.title}</span><h2>{topic.name}</h2><p>{topic.detail || '機械構造與運作概念'}</p></div><button className="outline-button" onClick={copyPrompt}><Copy size={15}/>{copied?'已複製':'複製 Claude 提問'}</button></div>
        {chapter.namesOnly ? <div className="names-only-note"><Layers3 size={18}/><div><b>本章依照目錄設定僅列名稱</b><p>此章保留題名瀏覽，不提供零件拆解或運作細節。</p></div></div> : <div className="simulator-grid"><Suspense fallback={<div className="viewer-loading">正在載入 3D 機構…</div>}><MechanismViewer topic={topic} profile={profile}/></Suspense><aside className="lesson-panel"><div className="lesson-top"><span><BookOpen size={15}/> 機械工程筆記</span><span>{notes.designStatus || '自學卡片'}</span></div><div className="lesson-block"><span className="lesson-index">01 / 原理</span><p>{notes.principle}</p></div><div className="lesson-block"><span className="lesson-index">02 / 動力路徑</span><div className="power-flow">{flowSteps.map((step, i) => <React.Fragment key={step}><span>{step}</span>{i < flowSteps.length-1 && <i>↓</i>}</React.Fragment>)}</div></div><div className="lesson-block"><span className="lesson-index">03 / 想一想</span><p>{notes.question}</p></div><div className="concept-pills">{notes.concepts.map(c => <span key={c}>{c}</span>)}</div><div className="lesson-source">{notes.caveat || '概念提示依題目分類整理；此模型用於理解原理，不代表實物比例、製造尺寸或工程級物理分析。'}</div><MathCoursePanel course={profile?.mathCourse} topicId={topic.id}/></aside></div>}
      </div></section>
      <section className="catalog-section" id="catalog"><div className="section-wrap"><div className="section-kicker"><span>02 / MECHANICAL INDEX</span><span>10 章 · {allTopics.length} 個主題</span></div><div className="catalog-heading"><div><h2>挑一個機械，<em>往裡看。</em></h2><p>搜尋名稱或原理關鍵字，選取題目後即可載入該題的互動模型、拆解順序與運作說明。</p></div><label className="catalog-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="搜尋機械、原理或編號" aria-label="搜尋目錄"/>{query && <button onClick={()=>setQuery('')} aria-label="清除搜尋">×</button>}</label></div><div className="chapter-tabs" aria-label="章節篩選"><button className={chapterFilter===0?'active':''} onClick={()=>chooseChapter(0)}>全部 <span>{allTopics.length}</span></button>{chapters.map(ch=><button key={ch.id} className={chapterFilter===ch.id?'active':''} onClick={()=>chooseChapter(ch.id)}><span>{String(ch.id).padStart(2,'0')}</span> {ch.title}</button>)}</div><div className="catalog-status"><span>{chapterFilter ? `第 ${chapterFilter} 章 · ${chapters[chapterFilter-1].title}` : '全部章節'}</span><span>{filteredTopics.length} 個題目</span></div><div className="topic-grid">{filteredTopics.map(item=><button key={item.id} className={`topic-card ${topicId===item.id?'current':''}`} onClick={()=>{setTopicId(item.id); if(chapterFilter===0)setChapterFilter(item.chapter);}}><span className="topic-code">{item.chapter}-{item.number}</span><span className="topic-name">{item.name}</span>{item.detail && <span className="topic-detail">{item.detail}</span>}<ChevronRight className="topic-arrow" size={16}/></button>)}</div>{filteredTopics.length===0 && <div className="no-results">找不到符合的題目。試試機械名稱、原理或章節編號。</div>}<p className="catalog-note">151 個題目各自對應專屬的 3D 部件、拆解位移、四階段運作與原理解說；模型採教學示意幾何，並非工程級 CAD、實物尺寸或安全認證資料。</p></div></section>
      <section className="study-section" id="study"><div className="section-wrap"><div className="section-kicker light"><span>03 / SELF-STUDY METHOD</span><span>從觀察到理解</span></div><div className="study-heading"><h2>看動作，<em>學原理。</em></h2><p>用一個固定順序分析機械，將每次拆解變成練習。</p></div><div className="study-steps"><article><span>01 / OBSERVE</span><div className="study-icon">◉</div><h3>先觀察整體</h3><p>辨認輸入端、輸出端與工作負載。先說出它要完成什麼任務。</p></article><article><span>02 / DISASSEMBLE</span><div className="study-icon">⌗</div><h3>逐件拆開</h3><p>使用拆解滑桿查看零件配置。想一想支承、傳動與接觸面各自的作用。</p></article><article><span>03 / TRACE</span><div className="study-icon">↗</div><h3>追蹤力與能量</h3><p>沿著動力路徑追蹤力量、位移與轉速如何從輸入傳到輸出。</p></article><article><span>04 / ASK</span><div className="study-icon">?</div><h3>提出更好的問題</h3><p>更換一個零件或條件，思考哪些動作會改變，再用模擬器驗證想法。</p></article></div></div></section>
      <section className="install-section" id="install"><div className="section-wrap install-wrap"><div className="section-kicker light"><span>04 / BUILD YOUR OWN</span><span>使用原始開源技能</span></div><div className="install-grid"><div className="install-copy"><h2>把好奇心，<br/><em>變成模擬器。</em></h2><p>Teardown 是 Claude Code 技能。把題目用自然語言交給 Claude，即可在你的專案中生成可拆解的機械模擬器。</p><div className="requirements"><h3>執行需求</h3><div><span>Node.js</span><b>20 或以上</b></div><div><span>套件與瀏覽器</span><b>npm + Playwright Chromium</b></div><div><span>影片輸出（選用）</span><b>ffmpeg</b></div><div><span>音效輸出（選用）</span><b>Python 3</b></div></div></div><div className="install-steps"><div className="install-step"><span className="step-num">01</span><div><h3>安裝 Claude Code 技能</h3><p>在終端機執行以下指令：</p><div className="command-box"><span className="command-prompt">$</span><input id="install-cmd" readOnly value={install} aria-label="安裝指令"/><button onClick={copyInstall}>{copied?<Check size={17}/>:<Copy size={17}/>}<span>{copied?'已複製':'複製'}</span></button></div></div></div><div className="install-step"><span className="step-num">02</span><div><h3>安裝相依套件與 Chromium</h3><p>切換到技能安裝目錄，執行一次：</p><div className="code-single"><span>$</span> npm install &amp;&amp; npx playwright install chromium</div></div></div><div className="install-step"><span className="step-num">03</span><div><h3>提出一個機械問題</h3><p>開啟 Claude Code，從目錄選一題或自己提出題目。</p><div className="quote-box">「拆解一個調速器，讓我看離心力如何控制轉速。」</div></div></div></div></div><div className="install-footer"><span>OPEN SOURCE UNDER MIT LICENSE</span><a href="https://github.com/elvarofficial/teardown" target="_blank" rel="noreferrer">GitHub 專案與原始碼 <ArrowUpRight size={14}/></a></div></div></section>
      <footer className="footer"><a className="brand" href="#top"><span className="brand-icon"><i/><i/><i/></span><span>TEARDOWN<span className="brand-dot">.</span></span></a><p>一個開源的 Claude Code 技能。<br/>用拆解理解機械工程。</p><div className="footer-right"><a href="https://github.com/elvarofficial/teardown" target="_blank" rel="noreferrer"><Github size={16}/> GitHub <ArrowUpRight size={13}/></a><span>OBSERVE · DISASSEMBLE · UNDERSTAND</span></div></footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
