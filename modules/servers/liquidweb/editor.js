(() => {
    'use strict';
    for (const root of document.querySelectorAll('.lw-editor:not([data-ready])')) {
        root.dataset.ready = '1';
        const {config, lang: t} = JSON.parse(root.dataset.model);
        const form = root.querySelector('form');
        const panel = form.querySelector('.lw-controls');
        const open = root.querySelector('.lw-open');
        const current = root.closest('section').querySelector('.lw-current');
        const columns = {label:'fwName',destination_port:'fwPort',protocol:'fwProtocol',source_ip:'fwSource',destination_ip:'fwDest',action:'fwAction'};
        let mode, rules, allowed, reviewing, origins, reordering, options, loading, failed;
        const el = (tag, text, parent = panel) => {
            const node = document.createElement(tag);
            if (text !== undefined) node.textContent = text;
            parent.appendChild(node);
            return node;
        };
        const button = (key, fn, parent = panel) => {
            const control = el('button', t[key], parent);
            control.type = 'button';
            control.className = 'btn btn-default btn-sm';
            control.addEventListener('click', fn);
            return control;
        };
        const pretty = value => ['*','any'].includes(value) ? t.fwAny : value;
        const action = value => value === 'allow' ? t.fwAllow : t.fwDeny;
        const describe = r => [r.label, action(r.action), pretty(r.protocol), t.fwPort+' '+pretty(r.destination_port), pretty(r.source_ip)+' → '+pretty(r.destination_ip)].join(' · ');
        function select(label, values, selection, parent) {
            const wrapper = el('label',label,parent);
            const field = el('select',undefined,wrapper);
            field.className = 'form-control';
            for (const [value,name] of values) {
                const option = el('option',name,field);
                option.value = value;
                option.selected = value === selection;
            }
            return field;
        }
        function ruleEditor(index, host = panel) {
            const original = rules[index] || {label:'', action:'allow', protocol:'tcp', source_ip:'*', destination_ip:'*', destination_port:''};
            if (host === panel) panel.replaceChildren();
            else { host.replaceChildren(); const cell=el('td',undefined,host);cell.colSpan=7;host=cell; }
            el('h5', index === rules.length ? t.fwAdd : t.fwEdit, host);
            el('p',t.fwInputHint,host);
            const fields = el('div',undefined,host); fields.className='lw-fields';
            const controls = {};
            for (const [key,title] of [['label','fwName'],['destination_port','fwPort'],['protocol','fwProtocol'],['source_ip','fwSource'],['destination_ip','fwDest'],['action','fwAction']]) {
                if (key === 'action' || key === 'protocol') {
                    const choices = key === 'action' ? [['allow',t.fwAllow],[original.action === 'drop'?'drop':'deny',t.fwDeny]] : ['any','tcp','udp','icmp'].map(v=>[v,v==='any'?t.fwAny:v.toUpperCase()]);
                    controls[key]=select(t[title],choices,original[key],fields);
                } else {
                    const label=el('label',t[title],fields);
                    const field=el('input',undefined,label);
                    field.className='form-control'; field.value=original[key]; field.required=key!=='label';
                    field.maxLength=key==='label'?128:80;
                    if (key==='destination_port') field.pattern='(?:\\*|[1-9][0-9]{0,4}(?:[-:][1-9][0-9]{0,4})?)'.replace('[-:]','(?:-|:)');
                    controls[key]=field;
                }
            }
            button('fwApplyRow',()=>{
                if (!form.reportValidity()) return;
                if(index===rules.length) origins.push(null);
                rules[index]=Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.value.trim()]));
                draw();
            },host);
            if(index<rules.length) button('fwRemove',()=>{rules.splice(index,1);origins.splice(index,1);draw();},host);
            button('fwCancel',draw,host);
            controls.label.focus();
        }
        const payload = () => mode==='basic'?{type:mode,allow:[...allowed].sort()}:mode==='advanced'?{type:mode,rules}:{type:mode};
        const ruleKey = r=>JSON.stringify(Object.keys(r).sort().map(k=>[k,String(r[k])]));
        const same = () => mode===config.type && (mode==='basic'?JSON.stringify([...allowed].sort())===JSON.stringify([...config.allow].sort()):mode==='advanced'?JSON.stringify(rules.map(ruleKey))===JSON.stringify(config.rules.map(ruleKey)):true);
        async function getOptions() {
            loading=true;failed=false;
            try {
                const url=new URL(form.action);url.searchParams.set('lw_catalog','1');
                const reply=await fetch(url,{credentials:'same-origin',cache:'no-store'});
                if(!reply.ok) throw Error();
                const page=new DOMParser().parseFromString(await reply.text(),'text/html');
                const list=JSON.parse(page.querySelector('[data-lw-catalog]').dataset.lwCatalog);
                if(!Array.isArray(list)||!list.length||!list.every(item=>typeof item==='string')) throw Error();
                options=list;
            } catch {failed=true;}
            loading=false;
            if(mode==='basic'&&!form.hidden&&!reviewing) draw();
        }
        function changes() {
            const list=el('ul');
            const item=(prefix,value)=>el('li',prefix+' · '+value,list);
            if(mode!==config.type) item(t.fwMode,t['fw_'+config.type]+' → '+t['fw_'+mode]);
            if(mode==='none') el('p',t.fwNoFilter);
            const oldAllow=config.allow||[], oldRules=config.rules||[];
            if(mode==='basic') for(const name of allowed) if(!oldAllow.includes(name)) item(t.fwAdded,name);
            for(const name of oldAllow) if(mode!=='basic'||!allowed.has(name)) item(t.fwDeleted,name);
            oldRules.forEach((rule,i)=>{if(mode!=='advanced'||!origins.includes(i))item(t.fwDeleted,describe(rule));});
            if(mode!=='advanced')return;
            rules.forEach((rule,i)=>{
                const id=origins[i],old=oldRules[id];
                if(id===null||!old){item(t.fwAdded,describe(rule));return;}
                for(const [key,name] of Object.entries(columns)) {
                    if(String(old[key])===String(rule[key]))continue;
                    const fmt=key==='action'?action:pretty;
                    item(old.label||'#'+(id+1),t[name]+': '+fmt(old[key])+' → '+fmt(rule[key]));
                }
            });
            const order=origins.filter(id=>id!==null);
            if(order.some((id,i)=>i>0&&id<order[i-1]))item(t.fwOrder,rules.map(r=>r.label||describe(r)).join(' → '));
        }
        function draw() {
            reviewing=false; panel.replaceChildren();
            const picker=select(t.fwMode,['basic','advanced','none'].map(v=>[v,t['fw_'+v]]),mode,panel);
            picker.addEventListener('change',()=>{mode=picker.value;draw();});
            if(mode!==config.type) el('p',t.fwModeHint);
            if(mode==='none') el('p',t.fwNoFilter);
            if(mode==='basic') {
                const group=el('div');group.className='lw-fields';
                if(!options){
                    if(failed)button('fwRetry',()=>{failed=false;draw();},group);
                    else {el('p',t.fwLoading,group);if(!loading)getOptions();}
                }
                for(const name of options||[]) {
                    const line=el('label',undefined,group);
                    const box=el('input',undefined,line);box.type='checkbox';box.checked=allowed.has(name);
                    line.append(document.createTextNode(' '+name));
                    box.addEventListener('change',()=>box.checked?allowed.add(name):allowed.delete(name));
                }
            }
            if(mode==='advanced') {
                button('fwAdd',()=>ruleEditor(rules.length));
                if(rules.length>1)button(reordering?'fwFinish':'fwReorder',()=>{reordering=!reordering;draw();});
                const wrap=el('div');wrap.className='table-responsive';
                const table=el('table',undefined,wrap);table.className='table table-striped lw-rules';
                const header=el('tr',undefined,el('thead',undefined,table));
                for(const key of [...Object.values(columns),'fwActions'])el('th',t[key],header).scope='col';
                const body=el('tbody',undefined,table);
                rules.forEach((r,i)=>{
                    const row=el('tr',undefined,body);
                    for(const [key,name] of Object.entries(columns)) {
                        const field=el(key==='label'?'th':'td',key==='action'?action(r[key]):pretty(r[key]),row);
                        field.dataset.label=t[name];
                    }
                    const cell=el('td',undefined,row);
                    if(!reordering)button('fwEdit',()=>{
                        draw();
                        ruleEditor(i,panel.querySelector('tbody').rows[i]);
                        panel.querySelectorAll('button,select').forEach(control=>{if(!control.closest('td[colspan]'))control.disabled=true;});
                    },cell);
                    else for(const [step,label] of [[-1,'fwUp'],[1,'fwDown']]) {
                        const j=i+step;
                        if(j>=0&&j<rules.length)button(label,()=>{
                            [rules[i],rules[j]]=[rules[j],rules[i]];
                            [origins[i],origins[j]]=[origins[j],origins[i]];draw();
                        },cell);
                    }
                });
                if(!rules.length)el('p',t.fwEmptyDraft);
            }
            const status=el('p','');status.setAttribute('role','status');
            button('fwReview',()=>{
                if(mode==='basic'&&!options){status.textContent=t.fwRetry;return;}
                if (same()) {status.textContent=t.fwSame;return;}
                if ((mode==='basic'&&!allowed.size)||(mode==='advanced'&&!rules.length)) {status.textContent=t.fwMissing;return;}
                reviewing=true;panel.replaceChildren();
                el('h5',t.fwDraft);changes();
                const line=el('label');const box=el('input',undefined,line);box.type='checkbox';box.required=true;box.name='lw_confirm';box.value='1';
                line.append(document.createTextNode(' '+t.fwConfirm));
                button('fwBack',draw);const save=el('button',t.fwSave);save.type='submit';save.className='btn btn-primary';save.disabled=true;
                box.addEventListener('change',()=>save.disabled=!box.checked);
            });
            button('fwCancel',()=>{form.hidden=true;current.hidden=false;open.hidden=false;open.focus();});
        }
        form.addEventListener('submit',event=>{
            if (!reviewing || !form.querySelector('[name=lw_confirm]:checked')) {event.preventDefault();return;}
            form.elements.lw_config.value=JSON.stringify(payload());
        });
        open.hidden=false;
        function start() {
            mode=config.type;rules=(config.rules||[]).map(r=>({...r}));allowed=new Set(config.allow||[]);
            origins=rules.map((r,i)=>i);reordering=false;current.hidden=true;
            open.hidden=true;form.hidden=false;draw();
        }
        open.addEventListener('click',start);
        start();
    }
})();