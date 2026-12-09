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
  if (topic.id === '1-1' && !profile) return {
    principle: 'The firebox heats the boiler water. Steam enters the cylinder and drives the piston. The piston rod, crank, and connecting rod convert reciprocating motion into driving-wheel rotation; adhesion between the wheel and rail propels the locomotive.',
    trace: 'Fuel combustion → steam generation in the boiler → piston driven by the cylinder → crank and connecting rod → driving wheels and rails',
    question: 'Which component converts steam pressure into linear force? How does crank radius affect piston stroke? Why do the driving wheels need to be synchronized by coupling rods?',
    concepts: ['Heat-to-work conversion', 'Reciprocating-to-rotary motion', 'Crank and connecting rod', 'Wheel–rail traction'],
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
  if (/engine|steam|turbine|generat|windmill|wind turbine|hydro|motor|electric|fuel|pump|propulsion|jet|rotor|aircraft|airship|rocket/i.test(text)) return {
    principle: 'Convert an energy source into useful mechanical work, then transmit it to the output through shafts, blades, or other transmission components.',
    trace: 'Energy input → energy conversion → rotary/linear output → load',
    question: 'How is the input energy converted? Which component provides the output? Where might energy losses occur?',
    concepts: ['Energy conversion', 'Power and efficiency', 'Speed/torque'],
  };
  if (/ship|submarine|cable car|rail|shinkansen|vehicle|transport|track|bicycle|sailboat/i.test(text)) return {
    principle: 'Transmit driving force to a vehicle, while support, guidance, and stabilization mechanisms control its motion.',
    trace: 'Power source → transmission system → wheels/propulsor → movement and steering',
    question: 'What drives the motion? How does the vehicle maintain direction and stability? How does resistance affect its speed?',
    concepts: ['Drive and resistance', 'Transmission ratio', 'Stability and guidance'],
  };
  if (/robot|robotic arm|weav|machin|warehouse|production|harvest|bulldoz|feed|autom|stapler|coding|irrigat/i.test(text)) return {
    principle: 'Use actuators, transmission mechanisms, and control sequences to break a work cycle into repeatable actions.',
    trace: 'Command/sensing → actuator → linkage/guideway → end-effector task',
    question: 'Which component produces motion? How is the tool path constrained? How is the work cycle repeated?',
    concepts: ['Degrees of freedom', 'Actuators', 'Work cycle'],
  };
  if (/sensor|ranging|position|earthquake|pedometer|recorder|governor|brak|stabil|control/i.test(text)) return {
    principle: 'Sensors convert physical changes into readable signals; a controller uses those signals to adjust motion or output.',
    trace: 'Physical quantity → sensing/measurement → signal → decision and control',
    question: 'Which physical quantity does the system measure? How does the sensor reading affect subsequent actions?',
    concepts: ['Sensing and feedback', 'Input/output', 'Control precision'],
  };
  return {
    principle: 'Trace how an input action transfers force and displacement to the working end through component contacts, pivots, or transmissions.',
    trace: 'Input force/displacement → mechanism → output motion → working load',
    question: 'Which component acts as a pivot or transmission element? How do the input and output directions differ? What effects can friction have?',
    concepts: ['Force and torque', 'Displacement and velocity', 'Friction and support'],
  };
}

function MathCoursePanel({ course, topicId, language }) {
  const zh = language === 'zh';
  const levelLabels = { 'Elementary School': '國小', 'Middle School': '國中', 'High School': '高中', University: '大學', 'Graduate School': '研究所', 'Doctoral Level': '博士' };
  const [selectedLevel, setSelectedLevel] = useState('Elementary School');
  const level = course?.levels?.find(item => item.level === selectedLevel);
  return <section className="math-course" aria-label={zh ? '數學、物理與分級自學課程' : 'Mathematics, physics, and leveled self-study curriculum'}>
    <div className="math-course-title"><span className="lesson-index">{zh ? '04 / 數學與物理' : '04 / Mathematics &amp; Physics'}</span><span>{course ? `${course.equations.length} ${zh ? '個方程式' : 'equations'}` : (zh ? '課程載入中…' : 'Loading lesson…')}</span></div>
    {!course ? <p className="course-loading">{zh ? `正在載入 ${topicId} 的公式與分級課程。` : `Loading formulas and leveled curriculum for ${topicId}.`}</p> : <>
      <div className="equation-list">{course.equations.map((formula, index) => <details className="equation-card" key={`${formula.name}-${index}`} open={index === 0}>
        <summary><span>{formula.name}</span><code>{formula.equation}</code></summary>
        <div className="equation-body"><p className="equation-assumptions">{formula.assumptions}</p>
          <dl className="equation-vars">{formula.variables.map(variable => <div key={variable.symbol}><dt>{variable.symbol}</dt><dd>{variable.meaning} <i>({variable.unit})</i></dd></div>)}</dl>
          <div className="worked-example"><b>{zh ? '計算例題' : 'Worked Example'}</b><p>{formula.workedExample.question}</p><ol>{formula.workedExample.steps.map((step, i) => <li key={i}>{step}</li>)}</ol><strong>{formula.workedExample.answer}</strong></div>
        </div>
      </details>)}</div>
      <div className="course-levels"><div className="course-level-heading"><span className="lesson-index">{zh ? '05 / 六級自學路徑' : '05 / Six-Level Self-Study Path'}</span><span>{zh ? '依先備知識選擇程度' : 'Choose a level based on prerequisites'}</span></div>
        <div className="level-tabs" role="tablist" aria-label="Course level">{course.levels.map(item => <button key={item.level} role="tab" aria-selected={selectedLevel === item.level} className={selectedLevel === item.level ? 'active' : ''} onClick={() => setSelectedLevel(item.level)}>{zh ? (levelLabels[item.level] || item.level) : item.level}</button>)}</div>
        {level && <article className="level-card"><h4>{zh ? `${levelLabels[level.level] || level.level} 程度 · ${level.objective}` : `${level.level} Level · ${level.objective}`}</h4><p><b>{zh ? '先備知識：' : 'Prerequisites:'}</b> {level.prerequisites}</p><p>{level.lesson}</p><p><b>{zh ? '動手做：' : 'Hands-on activity:'}</b> {level.activity}</p><p><b>{zh ? '挑戰題：' : 'Challenge yourself:'}</b> {level.challenge}</p></article>}
        <p className="course-note">{zh ? '課程由直觀觀察逐步進展至數學模型與研究方法。博士級內容是延伸學習，並非入門門檻。所有公式皆為教學模型，應先檢視其假設再應用。' : 'The curriculum progresses from intuitive observation to mathematical models and research methods. The doctoral level is an extension, not an entry requirement. All formulas are teaching models; review their assumptions before applying them.'}</p>
      </div>
    </>}
  </section>;
}

const navigationCopy = {
  en: { simulator: '3D Simulator', index: 'Chapter Index', study: 'Study Path', source: 'Source Code', language: '繁中' },
  zh: { simulator: '3D 模擬器', index: '課程目錄', study: '自學路徑', source: '原始碼', language: 'EN' },
};

function App() {
  const [language, setLanguage] = useState(() => localStorage.getItem('teardown-language') === 'zh' ? 'zh' : 'en');
  const copy = navigationCopy[language];
  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-Hant' : 'en';
    localStorage.setItem('teardown-language', language);
  }, [language]);
  const [translations, setTranslations] = useState({});
  useEffect(() => {
    if (language !== 'zh' || Object.keys(translations).length) return;
    fetch('/locales/zh-Hant/strings.json').then(response => { if (!response.ok) throw new Error('Traditional Chinese translations unavailable'); return response.json(); }).then(setTranslations).catch(() => {});
  }, [language, translations]);
  const localize = value => language === 'zh' ? (translations[value] || value) : value;
  const [query, setQuery] = useState('');
  const [chapterFilter, setChapterFilter] = useState(0);
  const [topicId, setTopicId] = useState(allTopics[0].id);
  const [profiles, setProfiles] = useState({});
  const [copied, setCopied] = useState(false);
  const [menu, setMenu] = useState(false);
  const sourceTopic = allTopics.find(item => item.id === topicId) || allTopics[0];
  const topic = { ...sourceTopic, name: localize(sourceTopic.name), detail: localize(sourceTopic.detail), chapterTitle: localize(sourceTopic.chapterTitle) };
  const sourceChapter = chapters.find(item => item.id === topic.chapter);
  const chapter = sourceChapter ? { ...sourceChapter, title: localize(sourceChapter.title) } : sourceChapter;
  useEffect(() => {
    const profileKey = `${language}:${topic.id}`;
    if (profiles[profileKey]) return undefined;
    let active = true;
    const profilePath = language === 'zh' ? `/locales/zh-Hant/model-specs/${topic.id}.json` : `/model-specs/${topic.id}.json`;
    fetch(profilePath)
      .then(response => { if (!response.ok) throw new Error(`Profile ${topic.id} not found`); return response.json(); })
      .then(data => { if (active) setProfiles(current => ({ ...current, [profileKey]: data })); })
      .catch(() => {});
    return () => { active = false; };
  }, [topic.id, language, profiles]);
  const profile = profiles[`${language}:${topic.id}`];
  const notes = studyNotes(topic, profile);
  const flowSteps = Array.isArray(notes.trace) ? notes.trace : notes.trace.split(' → ');
  const filteredTopics = useMemo(() => allTopics.map(item => ({ ...item, name: localize(item.name), detail: localize(item.detail), chapterTitle: localize(item.chapterTitle) })).filter(item => (chapterFilter === 0 || item.chapter === chapterFilter) && `${item.chapterTitle} ${item.name} ${item.detail} ${item.chapter}-${item.number}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [query, chapterFilter, language, translations]);
  const chooseChapter = id => {
    setChapterFilter(id);
    if (id !== 0) setTopicId(allTopics.find(item => item.chapter === id)?.id || allTopics[0].id);
  };
  const copyInstall = async () => { try { await navigator.clipboard.writeText(install); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { document.querySelector('#install-cmd')?.select(); } };
  const copyPrompt = async () => { const prompt = `Create a disassemblable 3D mechanical simulator for “${topic.name}”. Explain ${topic.detail || 'its structure and operating principles'} and introduce the main components step by step.`; try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {} };
  return <>
    <header className="topbar"><a className="brand" href="#top"><span className="brand-icon"><i/><i/><i/></span><span>TEARDOWN<span className="brand-dot">.</span></span><span className="brand-sub">MECHANICAL ATLAS</span></a><nav className={menu ? 'nav open' : 'nav'}><a href="#simulator">{copy.simulator}</a><a href="#catalog">{copy.index}</a><a href="#study">{copy.study}</a><a className="github-link" href="https://github.com/yip-lgtm/teardown" target="_blank" rel="noreferrer">{copy.source} <ArrowUpRight size={14}/></a></nav><button className="language-toggle" type="button" onClick={() => setLanguage(value => value === 'en' ? 'zh' : 'en')} aria-label={language === 'en' ? 'Switch interface to Traditional Chinese' : 'Switch interface to English'}>{copy.language}</button><button className="menu-btn" onClick={()=>setMenu(!menu)} aria-label="Open navigation menu">{menu?<X/>:<Menu/>}</button></header>
    <main id="top">
      <section className="learn-hero"><div className="learn-hero-copy"><div className="eyebrow"><span className="live-dot"/> OPEN MECHANICAL LEARNING ATLAS <span className="eyebrow-divider"/> 10 CHAPTERS</div><h1>Mechanical Engineering,<br/><span>Start by Taking It Apart.</span></h1><p>Choose a machine that interests you. Rotate it, take it apart, and trace its power path. From everyday devices to transportation, learn mechanical principles through dedicated 3D models and motion cycles.</p><div className="learn-hero-actions"><a className="btn-primary" href="#simulator">Open the 3D Simulator <ArrowRight size={16}/></a><a className="text-link" href="#catalog">Explore the 10-Chapter Index <ArrowDown size={15}/></a></div><div className="hero-chapter-count"><strong>10</strong><span>Chapters</span><b/><strong>151</strong><span>Lesson-Specific Model Specs</span><b/><strong>08</strong><span>Disassemblable Model Parts</span></div></div><div className="atlas-preview"><img src="/demos/bee.webp" alt="Interactive robotic bee mechanism demonstration"/><div className="preview-frame"><span>OPEN MECHANICAL ATLAS</span><span>FIG. 01 — HB-7 ROBOTIC BEE</span></div><div className="preview-callout">How does power<br/>reach the wings?</div></div><div className="learn-ticker"><span>OBSERVE&nbsp; / &nbsp;ROTATE&nbsp; / &nbsp;DISASSEMBLE&nbsp; / &nbsp;UNDERSTAND</span><span>OBSERVE&nbsp; / &nbsp;ROTATE&nbsp; / &nbsp;DISASSEMBLE&nbsp; / &nbsp;UNDERSTAND</span></div></section>
      <section className="simulator-section" id="simulator"><div className="section-wrap"><div className="section-kicker light"><span>01 / INTERACTIVE MODEL</span><span>Select a lesson to begin disassembly</span></div><div className="simulator-heading"><div><span className="chapter-label">CHAPTER {String(topic.chapter).padStart(2,'0')} / {chapter.title}</span><h2>{topic.name}</h2><p>{topic.detail || (language === 'zh' ? '機械結構與運作原理' : 'Mechanical structure and operating principles')}</p></div><button className="outline-button" onClick={copyPrompt}><Copy size={15}/>{copied?'Copied':'Copy Claude Prompt'}</button></div>
        {chapter.namesOnly ? <div className="names-only-note"><Layers3 size={18}/><div><b>{language === 'zh' ? '本章依目錄設定僅列題名' : 'This chapter lists titles only, as specified in the index'}</b><p>{language === 'zh' ? '本章提供課程題名，不包含零件拆解與運作細節。' : 'Browse the lesson titles in this chapter; component disassembly and operating details are not provided.'}</p></div></div> : <div className="simulator-grid"><Suspense fallback={<div className="viewer-loading">Loading 3D mechanism…</div>}><MechanismViewer topic={topic} profile={profile} language={language}/></Suspense><aside className="lesson-panel"><div className="lesson-top"><span><BookOpen size={15}/> {language === 'zh' ? '機械工程筆記' : 'Mechanical Engineering Notes'}</span><span>{notes.designStatus || 'Self-Study Card'}</span></div><div className="lesson-block"><span className="lesson-index">{language === 'zh' ? '01 / 原理' : '01 / Principle'}</span><p>{notes.principle}</p></div><div className="lesson-block"><span className="lesson-index">{language === 'zh' ? '02 / 能量路徑' : '02 / Power Path'}</span><div className="power-flow">{flowSteps.map((step, i) => <React.Fragment key={step}><span>{step}</span>{i < flowSteps.length-1 && <i>↓</i>}</React.Fragment>)}</div></div><div className="lesson-block"><span className="lesson-index">{language === 'zh' ? '03 / 思考問題' : '03 / Think About It'}</span><p>{notes.question}</p></div><div className="concept-pills">{notes.concepts.map(c => <span key={c}>{c}</span>)}</div><div className="lesson-source">{notes.caveat || 'Concept notes are organized by lesson topic. This model illustrates principles; it does not represent physical scale, manufacturing dimensions, or engineering-grade physical analysis.'}</div><MathCoursePanel course={profile?.mathCourse} topicId={topic.id} language={language}/></aside></div>}
      </div></section>
      <section className="catalog-section" id="catalog"><div className="section-wrap"><div className="section-kicker"><span>02 / MECHANICAL INDEX</span><span>10 chapters · {allTopics.length} topics</span></div><div className="catalog-heading"><div><h2>Choose a machine,<em> look inside.</em></h2><p>Search by machine name, principle, or keyword. Select a lesson to load its interactive model, disassembly sequence, and operating explanation.</p></div><label className="catalog-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search machines, principles, or lesson IDs" aria-label="Search the catalog"/>{query && <button onClick={()=>setQuery('')} aria-label="Clear search">×</button>}</label></div><div className="chapter-tabs" aria-label="Filter chapters"><button className={chapterFilter===0?'active':''} onClick={()=>chooseChapter(0)}>All <span>{allTopics.length}</span></button>{chapters.map(ch=><button key={ch.id} className={chapterFilter===ch.id?'active':''} onClick={()=>chooseChapter(ch.id)}><span>{String(ch.id).padStart(2,'0')}</span> {ch.title}</button>)}</div><div className="catalog-status"><span>{chapterFilter ? `Chapter ${chapterFilter} · ${chapters[chapterFilter-1].title}` : 'All chapters'}</span><span>{filteredTopics.length} lessons</span></div><div className="topic-grid">{filteredTopics.map(item=><button key={item.id} className={`topic-card ${topicId===item.id?'current':''}`} onClick={()=>{setTopicId(item.id); if(chapterFilter===0)setChapterFilter(item.chapter);}}><span className="topic-code">{item.chapter}-{item.number}</span><span className="topic-name">{item.name}</span>{item.detail && <span className="topic-detail">{item.detail}</span>}<ChevronRight className="topic-arrow" size={16}/></button>)}</div>{filteredTopics.length===0 && <div className="no-results">No matching lessons. Try a machine name, principle, or chapter number.</div>}<p className="catalog-note">Each of the 151 lessons has dedicated 3D components, exploded-view offsets, a four-stage motion sequence, and a principle explanation. Models use illustrative teaching geometry; they are not engineering-grade CAD, physical dimensions, or safety-certified data.</p></div></section>
      <section className="study-section" id="study"><div className="section-wrap"><div className="section-kicker light"><span>03 / SELF-STUDY METHOD</span><span>From Observation to Understanding</span></div><div className="study-heading"><h2>Watch the motion,<em> learn the principle.</em></h2><p>Analyze each machine in a consistent sequence and turn every teardown into a learning exercise.</p></div><div className="study-steps"><article><span>01 / OBSERVE</span><div className="study-icon">◉</div><h3>Observe the Whole</h3><p>Identify the input, output, and working load. First, describe the task the machine performs.</p></article><article><span>02 / DISASSEMBLE</span><div className="study-icon">⌗</div><h3>Disassemble It</h3><p>Use the disassembly slider to inspect component arrangement. Consider the role of each support, transmission, and contact surface.</p></article><article><span>03 / TRACE</span><div className="study-icon">↗</div><h3>Trace Force and Energy</h3><p>Follow the power path to see how force, displacement, and rotational speed travel from input to output.</p></article><article><span>04 / ASK</span><div className="study-icon">?</div><h3>Ask Better Questions</h3><p>Change a component or condition. Predict what motion will change, then test your idea in the simulator.</p></article></div></div></section>
      <section className="install-section" id="install"><div className="section-wrap install-wrap"><div className="section-kicker light"><span>04 / BUILD YOUR OWN</span><span>Use the Original Open-Source Skill</span></div><div className="install-grid"><div className="install-copy"><h2>Turn curiosity<br/><em>into a simulator.</em></h2><p>Teardown is a Claude Code skill. Describe a machine to Claude in natural language to generate a disassemblable mechanical simulator in your project.</p><div className="requirements"><h3>Requirements</h3><div><span>Node.js</span><b>20 or later</b></div><div><span>Packages and browser</span><b>npm + Playwright Chromium</b></div><div><span>Video output (optional)</span><b>ffmpeg</b></div><div><span>Audio output (optional)</span><b>Python 3</b></div></div></div><div className="install-steps"><div className="install-step"><span className="step-num">01</span><div><h3>Install the Claude Code Skill</h3><p>Run this command in your terminal:</p><div className="command-box"><span className="command-prompt">$</span><input id="install-cmd" readOnly value={install} aria-label="Install command"/><button onClick={copyInstall}>{copied?<Check size={17}/>:<Copy size={17}/>}<span>{copied?'Copied':'Copy'}</span></button></div></div></div><div className="install-step"><span className="step-num">02</span><div><h3>Install dependencies and Chromium</h3><p>Change to the skill installation directory and run once:</p><div className="code-single"><span>$</span> npm install &amp;&amp; npx playwright install chromium</div></div></div><div className="install-step"><span className="step-num">03</span><div><h3>Ask a Mechanical Question</h3><p>Open Claude Code, choose a lesson from the index, or propose your own topic.</p><div className="quote-box">“Take apart a governor and show me how centrifugal force controls rotational speed.”</div></div></div></div></div><div className="install-footer"><span>OPEN SOURCE UNDER MIT LICENSE</span><a href="https://github.com/elvarofficial/teardown" target="_blank" rel="noreferrer">GitHub Project and Source Code <ArrowUpRight size={14}/></a></div></div></section>
      <footer className="footer"><a className="brand" href="#top"><span className="brand-icon"><i/><i/><i/></span><span>TEARDOWN<span className="brand-dot">.</span></span></a><p>An open-source Claude Code skill.<br/>Understand mechanical engineering by taking things apart.</p><div className="footer-right"><a href="https://github.com/elvarofficial/teardown" target="_blank" rel="noreferrer"><Github size={16}/> GitHub <ArrowUpRight size={13}/></a><span>OBSERVE · DISASSEMBLE · UNDERSTAND</span></div></footer>
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
