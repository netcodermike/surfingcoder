import {inspectLimits} from './src/limits.js';
import {rhsScenario,solve} from './src/simplex.js';
import {defaults,scenarios,farmModel,compareWeather,expected,examples,worth} from './src/farm.js';
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>!Number.isFinite(x)?(x<0?'−∞':'∞'):x===0?'0':Math.abs(x)<.001?x.toExponential(4):x.toLocaleString('en-US',{maximumFractionDigits:3});
const money=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0});
let weather=structuredClone(scenarios),settings={...defaults},model,result,isFarm=true,step=0,fractions=false,active='overview';
const rowNames=['New cows','New hens','Soybeans · acres','Corn · acres','Wheat · acres','Neighbor work · winter/spring h','Neighbor work · summer/fall h'];
const metric=(label,value,note)=>`<div class="stat"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div>`;
function err(e){$('error').hidden=false;$('error').textContent=e.message??String(e);}
function clearError(){$('error').hidden=true;$('error').textContent='';}
function weatherInputs(){
 $('weather-inputs').querySelector('tbody').innerHTML=weather.map((s,i)=>`<tr><td>${esc(s.name)}</td>${['p','soy','corn','wheat'].map(k=>`<td><input type="number" step="any" ${k==='p'?'min="0" max="1"':''} value="${s[k]}" data-w="${i}" data-k="${k}" aria-label="${esc(s.name+' '+k)}" required></td>`).join('')}</tr>`).join('');
}
function readFarm(){
 const next=structuredClone(weather);document.querySelectorAll('[data-w]').forEach(e=>{const v=Number(e.value);if(e.value.trim()===''||!Number.isFinite(v)||Math.abs(v)>1e7)throw Error('Weather values must be finite numbers with magnitude at most 10 million.');next[+e.dataset.w][e.dataset.k]=v;});expected(next);
 const s={weather:$('weather').value,cowValue:$('historical').checked?35000:30000};for(const k of ['land','budget','winter','summer'])s[k]=Number($(k).value);
 const m=farmModel(s,next);weather=next;settings=s;return m;
}
function activate(tab,focus=false){active=tab;document.querySelectorAll('[role=tab]').forEach(b=>{const selected=b.dataset.tab===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;if(selected&&focus)b.focus();});document.querySelectorAll('[role=tabpanel]').forEach(p=>p.hidden=p.id!=='view-'+tab);}
document.querySelectorAll('[data-tab]').forEach((b,i,all)=>{b.onclick=()=>activate(b.dataset.tab);b.onkeydown=e=>{let j;if(e.key==='ArrowRight')j=(i+1)%all.length;if(e.key==='ArrowLeft')j=(i+all.length-1)%all.length;if(e.key==='Home')j=0;if(e.key==='End')j=all.length-1;if(j!==undefined){e.preventDefault();activate(all[j].dataset.tab,true);}};});
function optimize(m,farm){
 const solved=solve(m);clearError();model=structuredClone(m);isFarm=farm;result=solved;step=Math.max(0,result.history.length-1);
 $('model-json').value=JSON.stringify(model,null,2);$('model-label').textContent=farm?'PLOUGHMAN FARM / '+(settings.weather==='expected'?'EXPECTED WEATHER':weather[+settings.weather].name.toUpperCase()):'CUSTOM LINEAR PROGRAM / '+model.sense.toUpperCase();
 $('status').textContent=result.status==='optimal'?`Optimal · ${result.pivots} pivots · ${model.c.length} decisions · ${model.constraints.length} constraints`:({infeasible:'Infeasible: these constraints cannot all hold together.',unbounded:'Unbounded: the objective can improve without a finite bound.',iteration_limit:'Iteration limit reached; no optimality claim.',numerical_issue:'Numerical difficulty: rescale the model and check its coefficients.'}[result.status]??result.status);
 const ok=result.status==='optimal';$('export').disabled=false;
 $('metrics').innerHTML=ok?(farm?metric('Predicted year-end worth',money(result.value),settings.cowValue===35000?'Original LINGO valuation':'Using the stated $30,000 cow value')+metric('Planted acres',num(result.x[2]+result.x[3]+result.x[4]),`of ${num(settings.land)} total acres`)+metric('Additional livestock',`${num(result.x[0])} / ${num(result.x[1])}`,'cows / hens · continuous LP'):metric('Optimal objective',num(result.value),`${model.sense==='max'?'Maximum':'Minimum'} including constant ${num(model.constant??0)}`)+metric('Decision variables',String(model.c.length),'Nonnegative and continuous')+metric('Simplex pivots',String(result.pivots),'Both phases included')):metric('Solver status',result.status,'Inspect the tableau and model below.');
 renderOverview();renderTrace();renderWeather();renderSensitivity();document.querySelectorAll('.constraint-panel').forEach(showLimits);activate(active);
}
function renderOverview(){
 if(result.status!=='optimal'){$('view-overview').innerHTML='<div class="panel"><h2>No feasible finite optimum to display.</h2><p>Review the status above. Use the tableau to inspect Phase I or the improving unbounded direction, or revise the model.</p></div>';return;}
 const decisions=`<div class="panel decisions"><h2>Decision ledger</h2><div class="scroll"><table><caption>Values recomputed from the current model</caption><thead><tr><th>Decision</th><th>Optimal value</th><th>Reduced cost</th></tr></thead><tbody>${result.x.map((x,i)=>`<tr><td>${esc(isFarm?rowNames[i]:result.names[i])}</td><td>${num(x)}</td><td>${num(result.sensitivity[i].reducedCost)}</td></tr>`).join('')}</tbody></table></div></div>`;
 if(!isFarm){$('view-overview').innerHTML=decisions+`<div class="panel decisions"><h2>Constraint checks</h2>${constraintTable()}</div><p class="notice">Use the simplex tableau to follow every pivot. The sensitivity view reports local dual prices and one-at-a-time ranges.</p>`;return;}
 const x=result.x,values=[x[2],x[3],x[4],60+2*x[0],Math.max(0,settings.land-x[2]-x[3]-x[4]-60-2*x[0])],labels=['Soybeans','Corn','Wheat','Grazing','Unused'],colors=['#b18be5','#edc46c','#8ed3d6','#647c9a','#383141'];
 let tiles='';const total=settings.land||1;
 for(let i=0;i<160;i++){const pos=(i+.5)/160*total;let sum=0,k=values.findIndex(v=>(sum+=v)>pos);if(k<0)k=4;tiles+=`<rect x="${(i%20)*22}" y="${Math.floor(i/20)*22}" width="19" height="19" rx="3" fill="${colors[k]}" opacity="${.68+(i%3)*.13}"/>`;}
 const usage=[['Land',settings.land-values[4],settings.land],['Winter / spring',settings.winter-x[5],settings.winter],['Summer / fall',settings.summer-x[6],settings.summer],['Livestock investment',1500*x[0]+3*x[1],settings.budget]];
 $('view-overview').innerHTML=`<div class="overview-grid"><div class="panel"><div class="visual-title"><h2>The shape of the farm</h2><span>${num(settings.land)} acres</span></div><svg class="farm-map" viewBox="0 0 440 176" role="img" aria-label="Approximate land allocation: ${esc(values.map((v,i)=>labels[i]+' '+num(v)+' acres').join(', '))}">${tiles}</svg><div class="legend">${values.map((v,i)=>`<div><i style="background:${colors[i]}"></i>${labels[i]}<b>${num(v)}</b></div>`).join('')}</div><p class="small">Each tile represents about ${num(total/160)} acres. The ledger gives exact computed allocations.</p><div class="allocation"><div><span>Total cows / hens</span><strong>${num(30+x[0])} / ${num(2000+x[1])}</strong></div><div><span>Neighbor labor income</span><strong>${money(5*x[5]+5.5*x[6])}</strong></div></div></div><div class="panel"><h2>Where the limits matter</h2>${usage.map(([label,v,t])=>`<div class="resource-label"><span>${label}</span><strong>${num(v)} / ${num(t)}</strong></div><div class="track"><i style="width:${Math.min(100,Math.max(0,t?v/t*100:0))}%"></i></div>`).join('')}<h3>Binding constraints</h3>${result.residuals.filter(r=>r.binding).map(r=>`<span class="binding">${esc(r.name)}</span>`).join('')}<p class="small">A binding constraint has no slack. That alone does not guarantee a positive shadow price.</p><div class="notice">Animal purchases are fractional in a continuous LP. Rounding can violate feed, budget, or labor constraints.</div></div></div>${decisions}`;
}
function formatCell(x){if(!fractions||!Number.isFinite(x)||Math.abs(x)<1e-8)return num(x);for(let d=1;d<=1000;d++){const n=Math.round(x*d);if(Math.abs(x-n/d)<1e-7)return d===1?String(n):`${n}/${d}`;}return num(x);}
function renderTrace(){
 const h=result.history;if(!h.length){$('view-tableau').innerHTML='<div class="panel">No tableau snapshots available.</div>';return;}step=Math.min(step,h.length-1);const s=h[step],next=s.next;
 const row=(values,i,objective=false)=>`<tr class="${objective?'objective':''}"><td>${esc(objective?(s.phase==='I'?'w':'z'):s.columns[s.basis[i]].name)}</td>${values.map((v,j)=>`<td class="${next&&j===next.col?'enter ':''}${next&&i===next.row&&!objective?'leave ':''}${next&&i===next.row&&j===next.col&&!objective?'pivot':''}">${formatCell(v)}</td>`).join('')}<td>${!objective&&next&&next.ratios[i]!=null?formatCell(next.ratios[i]):'—'}</td></tr>`;
 $('view-tableau').innerHTML=`<div class="panel"><div class="visual-title"><h2>Watch a basis change.</h2><span class="phase-badge">PHASE ${s.phase} / ${s.pivots} PIVOTS</span></div><div class="tableau-tools"><button id="trace-first" aria-label="First tableau">|←</button><button id="trace-prev" aria-label="Previous tableau">←</button><span>${step+1} / ${h.length}</span><button id="trace-next" aria-label="Next tableau">→</button><button id="trace-last" aria-label="Final tableau">→|</button><label class="check"><input id="fractions" type="checkbox" ${fractions?'checked':''}> Fraction approximations</label></div><label class="sr-only" for="trace-step">Tableau step</label><input class="trace-range" id="trace-step" type="range" min="0" max="${h.length-1}" value="${step}" step="1"><p class="trace-note" aria-live="polite">${esc(s.message)}</p><div class="scroll"><table class="tableau"><caption>Highlighted column enters; highlighted row leaves; the bright cell is the next pivot.</caption><thead><tr><th>Basic</th>${s.columns.map(c=>`<th>${esc(c.name)}${c.kind==='artificial'?' *':''}</th>`).join('')}<th>RHS</th><th>Ratio</th></tr></thead><tbody>${s.rows.map((r,i)=>row(r,i)).join('')}${row(s.objective,-1,true)}</tbody></table></div><p class="small">s = slack · u = surplus · a* = artificial. Objective row uses z − cᵀx = 0. Tableau RHS excludes the fixed objective constant (${num(model.constant??0)}); Phase I instead shows −Σ artificial variables. For minimization, Phase II solves the negated objective.</p></div>`;
 $('trace-first').disabled=$('trace-prev').disabled=step===0;$('trace-last').disabled=$('trace-next').disabled=step===h.length-1;
 for(const [id,target]of [['trace-first',0],['trace-prev',step-1],['trace-next',step+1],['trace-last',h.length-1]])$(id).onclick=()=>{step=target;renderTrace();};
 $('trace-step').oninput=e=>{step=+e.target.value;renderTrace();$('trace-step').focus();};$('fractions').onchange=e=>{fractions=e.target.checked;renderTrace();};
}
function constraintTable(){
 return `<div class="constraint-panel">
   <label>Show limits
     <select class="limit-filter">
       <option value="all">All constraints</option>
       <option value="tight">Binding only</option>
       <option value="spare">With slack</option>
     </select>
   </label>
   <p class="small" role="status"></p><div class="scroll"></div>
 </div>`;
}
function showLimits(panel){
 const rows=inspectLimits(result.residuals,panel.querySelector('select').value);
 panel.querySelector('p').textContent=rows.length+' of '+result.residuals.length+' limits · sorted by absolute shadow price per unit';
 panel.querySelector('.scroll').innerHTML=rows.length
  ? `<table><thead><tr><th>Constraint</th><th>State</th><th>Left side</th><th>RHS</th><th>Slack / residual</th><th>Shadow price</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><td>${esc(r.name)}</td><td>${r.binding?'Binding':'Slack'}</td><td>${num(r.lhs)}</td><td>${num(r.rhs)}</td><td>${num(r.slack)}</td><td>${num(r.dual)}</td></tr>`).join('')}</tbody></table>`
  : '<p>No constraints match this filter.</p>';
}
document.addEventListener('change',event=>{
 if(event.target.matches('.limit-filter'))showLimits(event.target.closest('.constraint-panel'));
});

function renderWeather(){
 if(!isFarm||result.status!=='optimal'){$('view-weather').innerHTML='<div class="panel"><h2>Weather comparisons belong to the farm model.</h2><p>Optimize a feasible farm plan from the planning desk to explore all six weather outcomes.</p></div>';return;}
 const compare=compareWeather(settings,weather),outcomes=weather.map((_,i)=>worth(farmModel({...settings,weather:String(i)},weather),result.x));
 const scale=Math.max(...outcomes.map(Math.abs),1),ev=outcomes.reduce((s,v,i)=>s+v*weather[i].p,0),perfect=compare.plans.reduce((s,r,i)=>s+(r.status==='optimal'?r.value*weather[i].p:0),0),optimalExpected=solve(farmModel({...settings,weather:'expected'},weather),{trace:false});
 const gap=perfect-optimalExpected.value;
 const min=Math.min(...compare.outcomes.filter(Boolean).flat()),max=Math.max(...compare.outcomes.filter(Boolean).flat());
 $('view-weather').innerHTML=`<div class="panel"><div class="visual-title"><h2>One plan, six possible outcomes.</h2><span>Current plan held fixed</span></div><div class="charts">${outcomes.map((v,i)=>`<div class="bar-row"><span>${esc(weather[i].name)}</span><div class="bar-track"><i style="width:${Math.abs(v)/scale*100}%;${v<0?'background:#ce819a':''}"></i></div><b>${money(v)}</b></div>`).join('')}</div><p class="small">Bar lengths show absolute magnitude; minus signs indicate negative worth. Probabilities: ${weather.map(s=>`${esc(s.name)} ${num(s.p*100)}%`).join(' · ')}.</p><div class="metrics">${metric('Expected worth of this plan',money(ev),'Weighted across the six outcomes')+metric('Worst weather outcome',money(Math.min(...outcomes)),'For this fixed plan')+metric('Value of perfect information',money(gap),'Foresight optimum − expected-plan optimum')}</div><p class="small">Perfect foresight benchmark: ${money(perfect)}. This is not an attainable forecast. Expected-value optimization is not a worst-case or risk-averse objective.</p></div><div class="panel decisions"><h2>Plan-versus-weather payoff matrix</h2><p class="small">Rows are plans optimized for the named weather. Columns are the weather that actually occurs. Values are recalculated from full-precision decisions.</p><div class="scroll"><table class="payoff"><thead><tr><th>Plan optimized for ↓</th>${weather.map(w=>`<th>${esc(w.name)}</th>`).join('')}<th>Expected</th><th>Worst</th></tr></thead><tbody>${compare.outcomes.map((r,i)=>`<tr><th>${esc(weather[i].name)}</th>${r?r.map(v=>`<td class="heat" style="--heat:${Math.round(8+42*(v-min)/(max-min||1))}%">${money(v)}</td>`).join('')+`<td>${money(compare.summaries[i].expected)}</td><td>${money(compare.summaries[i].worst)}</td>`:'<td colspan="8">No optimum</td>'}</tr>`).join('')}</tbody></table></div></div>`;
}
function renderSensitivity(){
 if(result.status!=='optimal'){$('view-sensitivity').innerHTML='<div class="panel">Sensitivity analysis requires an optimal basis.</div>';return;}
 $('view-sensitivity').innerHTML=`<div class="panel"><h2>The marginal value of a resource</h2><p class="small">Shadow price is the local objective change per +1 unit of the original constraint RHS, holding objective coefficients and constant fixed. Equality rows show signed residual, not unused capacity.</p>${constraintTable()}${isFarm?'<p class="notice">Changing the farm investment fund also changes retained cash in the objective constant. Its total marginal effect is $1 plus the purchase-budget shadow price, while the basis remains valid.</p>':''}</div><div class="panel decisions"><h2>Objective coefficient ranges</h2><p class="small">One coefficient at a time. The current basis remains optimal inside each interval. These are coefficient values, not deltas; ±∞ means no finite bound in that direction.</p><div class="scroll"><table><thead><tr><th>Variable</th><th>Current</th><th>Lower limit</th><th>Upper limit</th></tr></thead><tbody>${result.sensitivity.map(r=>`<tr><td>${esc(r.name)}</td><td>${num(r.coefficient)}</td><td>${num(r.low)}</td><td>${num(r.high)}</td></tr>`).join('')}</tbody></table></div></div><div class="panel decisions"><h2>Constraint RHS ranges</h2><p class="small">One RHS at a time. Bounds refer to the algebraic model after accounting for existing livestock. For example, farm acreage RHS is total land minus the existing 60 grazing acres.</p><div class="scroll"><table><thead><tr><th>Constraint</th><th>Current RHS</th><th>Lower limit</th><th>Upper limit</th></tr></thead><tbody>${result.rhsRanges.map((r,i)=>`<tr><td>${esc(r.name)}</td><td>${num(model.constraints[i].b)}</td><td>${num(r.low)}</td><td>${num(r.high)}</td></tr>`).join('')}</tbody></table></div><p class="notice">Ranges do not certify simultaneous changes. Re-optimize when several estimates change. Floating-point tolerances and degeneracy can affect which optimal basis is reported.</p></div>`;
 renderRhsWhatIf();
}

function renderRhsWhatIf() {
 const section = document.createElement('section');
 section.className = 'panel decisions rhs-what-if';
 section.innerHTML = `<h2>Try a constraint change</h2>
  <p class="small">Change one algebraic right-hand side and solve that alternative without changing this model.</p>
  <form id="rhs-form" class="rhs-form">
    <label>Constraint <select id="rhs-choice">${result.residuals.map(({name},index)=>
      `<option value="${index}">${esc(name)}</option>`).join('')}</select></label>
    <label>New RHS <input id="rhs-proposal" type="number" step="any" min="-100000000" max="100000000" required></label>
    <button id="rhs-evaluate" type="submit">Solve alternative</button>
  </form>
  <p id="rhs-reading" class="notice" role="status"></p>`;
 $('view-sensitivity').append(section);
 const choice = $('rhs-choice'), input = $('rhs-proposal'), reading = $('rhs-reading');
 function reset() {
   const index = Number(choice.value);
   const current = model.constraints[index].b;
   const { low, high } = result.rhsRanges[index];
   input.value = current;
   reading.textContent = 'Current RHS ' + num(current) + ' · Same-basis range ' + num(low) + ' to ' + num(high);
 }
 choice.addEventListener('change',reset);
 $('rhs-form').addEventListener('submit',event=>{
   event.preventDefault();
   try {
     const tested = rhsScenario(model,result,Number(choice.value),input.valueAsNumber);
     if(tested.status!=='optimal') {
       reading.textContent = 'Alternative solver status · ' + tested.status.replaceAll('_',' ');
       return;
     }
     const approximation = tested.estimate===null ? 'Outside the current-basis range' : 'Shadow-price estimate '+num(tested.estimate);
     reading.textContent = 'Alternative objective '+num(tested.objective)+' · Actual change '+num(tested.change)+' · '+approximation;
   } catch (error) {
     reading.textContent = error.message;
   }
 });
 reset();
}
function download(name,value){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(value,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?String(v):v,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('farm-form').onsubmit=e=>{e.preventDefault();try{optimize(readFarm(),true);}catch(e){err(e);}};
$('reset').onclick=()=>{weather=structuredClone(scenarios);settings={...defaults};for(const k of ['land','budget','winter','summer'])$(k).value=defaults[k];$('weather').value='expected';$('historical').checked=false;weatherInputs();optimize(farmModel(defaults),true);};
$('export').onclick=()=>download('or-tableau-session.json',{version:1,model,settings:isFarm?settings:null,weather:isFarm?weather:null,result});
$('solve-json').onclick=()=>{try{optimize(JSON.parse($('model-json').value),false);}catch(e){err(e);}};
$('restore-model').onclick=()=>{try{$('model-json').value=JSON.stringify(readFarm(),null,2);clearError();}catch(e){err(e);}};
document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{try{optimize(structuredClone(examples[b.dataset.example]),false);}catch(e){err(e);}});
$('import').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>200000)throw Error('Import limit: 200 KB.');const value=JSON.parse(await f.text());optimize(value.model??value,false);clearError();}catch(e){err(e);}};
weatherInputs();optimize(farmModel(defaults),true);
