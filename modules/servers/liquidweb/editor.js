(() => {
    'use strict';
    for (const root of document.querySelectorAll('.lw-editor:not([data-ready])')) {
        root.dataset.ready = '1';
        const {config, options, lang: t} = JSON.parse(root.dataset.model);
        const form = root.querySelector('form');
        const panel = form.querySelector('.lw-controls');
        const open = root.querySelector('.lw-open');
        let mode, rules, allowed, reviewing;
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
        function ruleEditor(index) {
            const original = rules[index] || {label:'', action:'allow', protocol:'tcp', source_ip:'*', destination_ip:'*', destination_port:''};
            panel.replaceChildren();
            el('h5', index === rules.length ? t.fwAdd : t.fwEdit);
            el('p',t.fwInputHint);
            const fields = el('div'); fields.className='lw-fields';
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
                rules[index]=Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.value.trim()]));
                draw();
            });
            button('fwCancel',draw);
            controls.label.focus();
        }
        const payload = () => mode==='basic'?{type:mode,allow:[...allowed].sort()}:mode==='advanced'?{type:mode,rules}:{type:mode};
        const ruleKey = r=>JSON.stringify(Object.keys(r).sort().map(k=>[k,String(r[k])]));
        const same = () => mode===config.type && (mode==='basic'?JSON.stringify([...allowed].sort())===JSON.stringify([...config.allow].sort()):mode==='advanced'?JSON.stringify(rules.map(ruleKey))===JSON.stringify(config.rules.map(ruleKey)):true);
        function draw() {
            reviewing=false; panel.replaceChildren();
            const picker=select(t.fwMode,['basic','advanced','none'].map(v=>[v,t['fw_'+v]]),mode,panel);
            picker.addEventListener('change',()=>{mode=picker.value;draw();});
            if(mode!==config.type) el('p',t.fwModeHint);
            if(mode==='none') el('p',t.fwNoFilter);
            if(mode==='basic') {
                const group=el('div');group.className='lw-fields';
                for(const name of options) {
                    const line=el('label',undefined,group);
                    const box=el('input',undefined,line);box.type='checkbox';box.checked=allowed.has(name);
                    line.append(document.createTextNode(' '+name));
                    box.addEventListener('change',()=>box.checked?allowed.add(name):allowed.delete(name));
                }
            }
            if(mode==='advanced') {
                const list=el('ol');
                rules.forEach((r,i)=>{
                    const row=el('li',undefined,list);el('span',describe(r),row);
                    button('fwEdit',()=>ruleEditor(i),row);
                    button('fwRemove',()=>{rules.splice(i,1);draw();},row);
                    for(const [step,label] of [[-1,'fwUp'],[1,'fwDown']]) {
                        if (i+step>=0 && i+step<rules.length) button(label,()=>{[rules[i],rules[i+step]]=[rules[i+step],rules[i]];draw();},row);
                    }
                });
                if(!rules.length) el('p',t.fwEmptyDraft);
                button('fwAdd',()=>ruleEditor(rules.length));
            }
            const status=el('p','');status.setAttribute('role','status');
            button('fwReview',()=>{
                if (same()) {status.textContent=t.fwSame;return;}
                if ((mode==='basic'&&!allowed.size)||(mode==='advanced'&&!rules.length)) {status.textContent=t.fwMissing;return;}
                reviewing=true;panel.replaceChildren();
                el('h5',t.fwDraft);el('p',t['fw_'+config.type]+' → '+t['fw_'+mode]);
                if(mode==='none') el('p',t.fwNoFilter);
                if(mode==='basic') el('p',[...allowed].sort().join(', '));
                if(mode==='advanced') {const list=el('ol');for(const rule of rules)el('li',describe(rule),list);}
                const line=el('label');const box=el('input',undefined,line);box.type='checkbox';box.required=true;box.name='lw_confirm';box.value='1';
                line.append(document.createTextNode(' '+t.fwConfirm));
                button('fwBack',draw);const save=el('button',t.fwSave);save.type='submit';save.className='btn btn-primary';save.disabled=true;
                box.addEventListener('change',()=>save.disabled=!box.checked);
            });
            button('fwCancel',()=>{form.hidden=true;open.hidden=false;open.focus();});
        }
        form.addEventListener('submit',event=>{
            if (!reviewing || !form.querySelector('[name=lw_confirm]:checked')) {event.preventDefault();return;}
            form.elements.lw_config.value=JSON.stringify(payload());
        });
        open.hidden=false;
        open.addEventListener('click',()=>{
            mode=config.type;rules=(config.rules||[]).map(r=>({...r}));allowed=new Set(config.allow||[]);
            open.hidden=true;form.hidden=false;draw();panel.querySelector('select').focus();
        });
    }
})();