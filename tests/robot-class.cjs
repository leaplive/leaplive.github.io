// Install jsdom in an external test environment; see deploy/README.md.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const renderDirectory=process.env.LEAP_RENDER_OUTPUT;
const createCanvas=renderDirectory ? require('@napi-rs/canvas').createCanvas : null;
const root=path.resolve(__dirname,'../site');
const dom=new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'),{url:'https://leaplive.github.io',runScripts:'outside-only'});
const w=dom.window,$=id=>w.document.getElementById(id),timers=new Map(),surfaces=new WeakMap();let next=0;
w.HTMLCanvasElement.prototype.getContext=function(){
 if(!createCanvas)return new Proxy({},{get:()=>()=>{}});
 if(!surfaces.has(this))surfaces.set(this,createCanvas(this.width,this.height));
 return surfaces.get(this).getContext('2d');
};
w.matchMedia=()=>({matches:false});w.setInterval=fn=>{timers.set(++next,fn);return next;};w.clearInterval=id=>timers.delete(id);
const errors=[];w.addEventListener('error',e=>errors.push(e.error));
$('discussion-enabled').checked=false;
w.eval(fs.readFileSync(path.join(root,'robot-search.js'),'utf8'));
const Original=w.LEAPRobotSearch.Search;let searches=[];
w.LEAPRobotSearch.Search=class extends Original{constructor(options){super(options);searches.push(this);}};
for(const file of ['robot-demo.js','discussion.js','app.js'])w.eval(fs.readFileSync(path.join(root,file),'utf8'));
const change=(id,value)=>{$(id).value=String(value);$(id).dispatchEvent(new w.Event('change'));};
const tick=(n=1)=>{for(let i=0;i<n;i++)[...timers.values()].forEach(fn=>fn());assert.deepEqual(errors,[]);};
const finish=()=>{let n=0;while(timers.size&&n++<2000)tick();assert.equal(timers.size,0);};
const start=()=>{searches=[];$('run').click();};
const picture=name=>{if(!createCanvas)return;const canvas=w.document.querySelector('.robot-card:not([hidden]) canvas');fs.mkdirSync(renderDirectory,{recursive:true});fs.writeFileSync(path.join(renderDirectory,name+'.png'),surfaces.get(canvas).toBuffer('image/png'));};
$('robot-tab').click();assert.equal($('robot-algorithm').value,'mixed');assert.equal(w.document.querySelectorAll('#robot canvas').length,1);
assert.equal($('robot-roster').children.length,10);picture('class-ready');start();assert.equal(searches.length,10);
assert.equal(new Set(searches.map(s=>s.open)).size,10);assert.equal(new Set(searches.map(s=>s.parent)).size,10);
assert.deepEqual(searches.map(s=>s.algorithm),Array.from({length:10},(_,i)=>['astar','dijkstra','greedy'][i%3]));
tick(35);picture('class-search');
const snapshot=()=>searches.map(s=>[s.expanded,[...s.open],s.cost]);
let before=snapshot();$('robot-show-focus').click();assert.deepEqual(snapshot(),before);picture('student-search');
$('robot-roster').children[2].click();assert.equal($('robot-student').value,'2');assert.equal($('robot-student-algorithm').value,'greedy');
$('robot-show-class').click();assert.deepEqual(snapshot(),before);
$('robot-pause').click();before=snapshot();tick();assert.deepEqual(snapshot(),before);$('robot-step').click();assert.ok(searches.some((s,i)=>s.expanded>before[i][0]));$('robot-pause').click();finish();picture('class-routes');
assert.ok(searches.every(s=>s.done));assert.equal($('student-results').children.length,10);
for(const search of searches){for(let i=1;i<search.path.length;i++)assert.ok(search.neighbors(search.path[i-1]).includes(search.path[i]));}
change('robot-student-algorithm','dijkstra');start();assert.equal(searches[2].algorithm,'dijkstra');$('reset').click();
change('robot-preset','weighted');change('robot-task','same');start();assert.equal(new Set(searches.map(s=>s.start)).size,1);assert.equal(new Set(searches.map(s=>s.goal)).size,1);finish();
assert.ok(searches.filter(s=>s.algorithm!=='greedy').every(s=>s.cost===23));assert.ok(searches.filter(s=>s.algorithm==='greedy').every(s=>s.cost===57));
for(const n of [1,5,25,50]){change('student-count',n);start();assert.equal(searches.length,n);assert.equal($('robot-roster').children.length,n);change('robot-speed',20);finish();}
change('robot-preset','unreachable');start();finish();assert.ok(searches.every(s=>s.path.length===0));
change('student-count',1);change('robot-preset','open');change('robot-algorithm','compare');start();assert.equal(searches.length,3);finish();assert.equal(new Set(searches.map(s=>s.cost)).size,1);
// Discussion freezes all independent searches until the instructor continues.
change('robot-algorithm','mixed');change('student-count',10);change('robot-preset','maze');$('discussion-enabled').checked=true;start();
let ticks=0;while($('discussion-card').hidden&&ticks++<1000)tick();assert.equal($('discussion-stage').textContent,'Pause & predict');
before=snapshot();tick(5);$('robot-step').click();assert.deepEqual(snapshot(),before);$('discussion-continue').click();$('robot-pause').click();finish();
assert.equal($('discussion-stage').textContent,'Reflect & compare');assert.equal(($('discussion-question').textContent.match(/\?/g)||[]).length,1);
$('reset').click();assert.equal(timers.size,0);assert.equal($('discussion-card').hidden,true);
// Hover includes every owner of a shared endpoint and their separate algorithm.
$('discussion-enabled').checked=false;change('robot-task','same');start();tick();
const canvas=w.document.querySelector('#robot canvas');canvas.getBoundingClientRect=()=>({left:0,top:0,width:600,height:450});
canvas.dispatchEvent(new w.MouseEvent('pointermove',{clientX:45,clientY:225,bubbles:true}));
assert.match($('point-tooltip').textContent,/Student 1 · A\*/);assert.match($('point-tooltip').textContent,/Student 2 · Dijkstra/);assert.match($('point-tooltip').textContent,/Student 3 · Dijkstra/);
$('monte-tab').click();assert.equal(timers.size,0);
// Shared controls and question sequencing continue to work in the other demos.
for (const mode of ['graph','gradient','monte']) {
 $(mode+'-tab').click();$('discussion-enabled').checked=true;$('run').click();
 let n=0;while($('discussion-card').hidden&&n++<1000)tick();
 assert.equal($('discussion-stage').textContent,'Pause & predict');
 const state=$('student-results').textContent;tick(3);assert.equal($('student-results').textContent,state);
 $('discussion-continue').click();finish();assert.equal($('discussion-stage').textContent,'Reflect & compare');
 $('reset').click();
}
assert.deepEqual(errors,[]);dom.window.close();
console.log('PASS: independent mixed searches, per-student assignment, focus without restart, pause/step, valid routes, same-task optimality, all class sizes, unreachable goals, comparison, discussion checkpoints, hover owners, and cancellation. Browser geometry not tested.');
