{if !empty($lwCatalogOnly)}<span hidden data-lw-catalog="{$lwCatalog|escape:'html'}"></span>{elseif !$lwSuspended}
{literal}
<style>
.lw-server, .lw-server h3, .lw-server p, .lw-server dt, .lw-server dd {
    text-align: left !important;
}
.lw-server h3.panel-title {
    font-size: 1.125rem;
    line-height: 1.4;
    margin: 0;
}
.lw-server dl {
    display: grid;
    grid-template-columns: minmax(9rem, 1fr) minmax(0, 3fr);
    gap: .6rem 1.25rem;
    margin: 0 0 1.25rem;
}
.lw-server dl dt, .lw-server dl dd {
    float: none;
    width: auto;
    margin: 0;
    padding: 0;
    overflow-wrap: anywhere;
}
.lw-server .lw-rules th,.lw-server .lw-rules td { text-align:left; vertical-align:middle; }
.lw-server .lw-editor {margin:.75rem 0;text-align:left}
.lw-server .lw-editor [hidden] {display:none!important}
.lw-editor .lw-controls {padding:1rem;border:1px solid #bbb;border-radius:.5rem}
.lw-editor .lw-fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:.65rem}
.lw-editor .lw-controls label {display:block;text-align:left}
.lw-editor .lw-controls button,.lw-editor .lw-controls label {margin:.25rem}
.lw-editor li {margin:.4rem 0;text-align:left}
.lw-network [hidden] {display:none!important}
.lw-editor .lw-controls {border:0;padding:.25rem 0}
.lw-editor .lw-rules button {white-space:nowrap}
.lw-freshness {text-align:left;font-size:.9em}
.lw-freshness summary {cursor:pointer}
.lw-server dl dt { font-weight: 600; }
.lw-server p:last-child { margin-bottom: 0; }
.lw-server .lw-network { margin-top: 1.5rem; }
.lw-server .lw-network h4 { text-align: left; font-size: 1rem; }
.lw-server .lw-network img { display: block; width: 100%; height: auto; margin: .75rem 0; }
@media (max-width: 575px) {
    .lw-editor .lw-rules thead {position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
    .lw-editor .lw-rules,.lw-editor .lw-rules tbody,.lw-editor .lw-rules tr,.lw-editor .lw-rules td,.lw-editor .lw-rules th {display:block;width:auto}
    .lw-editor .lw-rules tr {padding:.65rem 0;border-bottom:1px solid #aaa}
    .lw-editor .lw-rules tbody td,.lw-editor .lw-rules tbody th {padding:.15rem .4rem;border:0}
    .lw-editor .lw-rules td[data-label]::before {content:attr(data-label) " · ";font-weight:600}

    .lw-server dl { grid-template-columns: minmax(0, 1fr); gap: .25rem; }
    .lw-server dl dd { margin-bottom: .75rem; }
}
</style>
{/literal}
<section class="lw-server panel panel-default card" aria-label="{$lwLang.serverInformation|escape:'html'}">
    <div class="panel-heading card-header"><h3 class="panel-title">{$lwLang.serverInformation|escape:'html'}</h3></div>
    <div class="panel-body card-body">
        {if $lwError}
            <p role="status">{$lwError|escape:'html'}</p>
        {else}
            <dl>
                {foreach $lwRows as $label => $value}
                    <dt>{$label|escape:'html'}</dt>
                    <dd>{$value|escape:'html'}</dd>
                {/foreach}
                <dt>{$lwLang.powerStatus|escape:'html'}</dt>
                <dd>{$lwPower|escape:'html'}</dd>
            </dl>
            <details class="lw-freshness"><summary>{$lwLang.lastChecked|escape:'html'} · {$lwUpdated|escape:'html'}</summary><p>{$lwLang.powerCached|escape:'html'}</p></details>
            {if $lwFirewallUrl}
                <section class="lw-network" aria-label="Cloud Firewall">
                    <h4>Cloud Firewall</h4>
                    {if $lwMessage}<p role="status" class="alert alert-info">{$lwMessage|escape:'html'}</p>{/if}
                    {if $lwFirewallOpened}
                        {if $lwFirewallError}
                            <p role="status">{$lwLang.fwError|escape:'html'}</p>
                        {else}
                            <div class="lw-current"><p><strong>{$lwFirewallMode|escape:'html'}</strong></p>
                            {if $lwDisplayRows}
                                <div class="table-responsive"><table class="table table-striped lw-rules"><thead><tr>
                                {foreach ['fwName','fwPort','fwProtocol','fwSource','fwDest','fwAction'] as $key}<th scope="col">{$lwLang[$key]|escape:'html'}</th>{/foreach}
                                </tr></thead><tbody>{foreach $lwDisplayRows as $r}<tr>
                                <th scope="row">{$r.label|escape:'html'}</th>
                                {foreach ['destination_port','protocol','source_ip','destination_ip'] as $key}<td>{if $r[$key] == '*' || $r[$key] == 'any'}{$lwLang.fwAny|escape:'html'}{else}{$r[$key]|escape:'html'}{/if}</td>{/foreach}
                                <td>{if $r.action == 'allow'}{$lwLang.fwAllow|escape:'html'}{elseif $r.action == 'deny' || $r.action == 'drop'}{$lwLang.fwDeny|escape:'html'}{else}{$r.action|escape:'html'}{/if}</td>
                                </tr>{/foreach}</tbody></table></div>
                            {elseif $lwFirewallRules}
                                <p>{if $lwFirewallBasic}{$lwLang.fwServices|escape:'html'}{else}{$lwLang.fwRules|escape:'html'}{/if}</p>
                                <ol style="text-align:left; overflow-wrap:anywhere">
                                    {foreach $lwFirewallRules as $rule}<li>{$rule|escape:'html'}</li>{/foreach}
                                </ol>
                            {elseif !$lwFirewallDisabled}
                                <p>{$lwLang.fwEmpty|escape:'html'}</p>
                            {/if}
                            </div>
                        {/if}
                    {/if}
                    {if $lwEditor}
                    <div class="lw-editor" data-model="{$lwEditor|escape:'html'}">
                        <button type="button" class="btn btn-primary lw-open" hidden>{$lwLang.fwManage|escape:'html'}</button>
                        <form method="post" action="{$lwFirewallUrl|escape:'html'}" hidden>
                            <input type="hidden" name="token" value="{$lwToken|escape:'html'}">
                            <input type="hidden" name="lw_revision" value="{$lwRevision|escape:'html'}">
                            <input type="hidden" name="lw_save" value="1"><input type="hidden" name="lw_config">
                            <div class="lw-controls"></div>
                        </form>
                    </div>
                    <script defer src="modules/servers/liquidweb/editor.js?v=2"></script>
                    {elseif $lwEditInfo}<p class="text-muted">{$lwEditInfo|escape:'html'}</p>{/if}
                    <a class="btn btn-default" href="{$lwFirewallUrl|escape:'html'}">{if $lwFirewallOpened}{$lwLang.fwRefresh|escape:'html'}{elseif $lwCanManage}{$lwLang.fwManage|escape:'html'}{else}{$lwLang.fwView|escape:'html'}{/if}</a>
                </section>
            {/if}
            <section id="lw-network" class="lw-network" aria-label="{$lwLang.networkTraffic|escape:'html'}">
                <h4>{$lwLang.networkTraffic|escape:'html'}</h4>
                {if $lwNetwork}
                    <p><strong>{$lwLang.dataUntil|escape:'html'} {$lwNetwork.until|escape:'html'}</strong></p>
                    <img src="{$lwNetwork.image|escape:'html'}" alt="{$lwLang.networkAlt|escape:'html'}" width="900" height="300">
                    <p class="text-muted"><small>{$lwNetwork.period|escape:'html'} · {$lwNetwork.count|escape:'html'} {$lwLang.samples|escape:'html'}. {$lwLang.networkExplanation|escape:'html'} {$lwLang.lastChecked|escape:'html'}: {$lwNetwork.updated|escape:'html'}.</small></p>
                {elseif $lwNetworkError}
                    <p role="status">{$lwNetworkError|escape:'html'}</p>
                {else}
                    <a class="btn btn-default" href="{$lwNetworkUrl|escape:'html'}">{$lwLang.viewNetwork|escape:'html'}</a>
                {/if}
            </section>
        {/if}
    </div>
</section>

{/if}
