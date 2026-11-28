window.__ModuleLoader__.load({id:`dsh-plugin-markdown`,factory:e=>{var t={exports:{}},n=t.exports;Object.defineProperty(n,Symbol.toStringTag,{value:`Module`});let r=e("react"),i=`dsh-plugin-markdown`,a={"toggle.source":`查看源码`,"toggle.diagram":`查看图表`,"diagram.label":`Mermaid 图表`},o={"toggle.source":`View source`,"toggle.diagram":`View diagram`,"diagram.label":`Mermaid diagram`};function s({code:e,streaming:t,children:n,scheme:i,t:a,render:o}){let[s,c]=(0,r.useState)(null),[l,u]=(0,r.useState)(!1);if((0,r.useEffect)(()=>{t||u(!1)},[e,t]),(0,r.useEffect)(()=>{if(t)return;let n=!1;return c(null),o(e,i).then(t=>{n||t===null||c({source:e,scheme:i,svg:t})}).catch(()=>{}),()=>{n=!0}},[e,o,i,t]),t||s===null||s.source!==e||s.scheme!==i)return n;let d=a(l?`toggle.diagram`:`toggle.source`),f=l?n:(0,r.createElement)(`div`,{className:`dshmd-diagram`,role:`img`,"aria-label":a(`diagram.label`),dangerouslySetInnerHTML:{__html:s.svg}});return(0,r.createElement)(`div`,{className:l?`dshmd dshmd-source`:`dshmd`},f,(0,r.createElement)(`button`,{type:`button`,className:`dshmd-toggle`,title:d,onClick:()=>{u(e=>!e)}},d))}let c=null,l=null,u=0;function d(){try{return e.async(`./client.mermaid.js`).then(e=>e.t).then(e=>e.default??e).catch(()=>f())}catch{return f()}}function f(){return c=null,Promise.resolve(null)}function p(){return c??=d(),c}function m(e,t){l!==t&&(e.initialize({startOnLoad:!1,securityLevel:`strict`,suppressErrorRendering:!0,theme:t===`dark`?`dark`:`default`}),l=t)}let h=async(e,t)=>{let n=await p();if(n===null)return null;try{m(n,t);let r=`dshmd-svg-${++u}`,{svg:i}=await n.render(r,e);return i}catch{return null}},g=[`slots`,`locale`,`theme`],_=`conversation.chat.markdown.fence`;function v(e){return(0,r.useSyncExternalStore)(t=>e.on(`theme/change`,t),()=>e.theme.getTheme().active.colorScheme)}function y(e){return function(t){let n=v(e);return(0,r.createElement)(s,{code:t.code,streaming:t.streaming,children:t.children,t:t.t,scheme:n,render:h})}}function b(e){e.effect(()=>e.locale.register(i,{zh:a,en:o}),`markdown: dictionaries`),e.effect(()=>{if(typeof document>`u`||document.querySelector(`style[data-dsh-markdown]`)!==null)return()=>{};let e=document.createElement(`style`);return e.setAttribute(`data-dsh-markdown`,``),e.textContent=`
.dshmd { position: relative; }
.dshmd:not(.dshmd-source) {
  padding: 14px 16px;
  background: var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-layer-2));
  border-radius: var(--dsw-radius-lg, 12px);
}
.dshmd-diagram { overflow-x: auto; }
.dshmd-diagram svg { display: block; max-width: 100%; height: auto; margin: 0 auto; }
.dshmd-toggle {
  position: absolute; right: 10px; bottom: 10px; z-index: 1;
  display: inline-flex; align-items: center; height: 24px; padding: 0 10px;
  border: 0; border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.16));
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit; font-size: 12px; line-height: 1; cursor: pointer;
  opacity: 0; transition: opacity 120ms ease;
}
.dshmd:hover .dshmd-toggle,
.dshmd-toggle:focus-visible,
.dshmd-source .dshmd-toggle { opacity: 1; }
@media (hover: none) {
  .dshmd-toggle { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .dshmd-toggle { transition: none; }
}
`,document.head.append(e),()=>{e.remove()}},`markdown: styles`);let t=y(e);e.slots.inject(_,()=>e.slots.register({name:_,id:`dsh-plugin-markdown/fence/mermaid`,key:`mermaid`,locale:i},t))}return n.apply=b,n.inject=g,t.exports}});
//# sourceMappingURL=client.js.map