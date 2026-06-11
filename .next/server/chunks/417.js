"use strict";exports.id=417,exports.ids=[417],exports.modules={9576:(e,o,n)=>{n.d(o,{Z:()=>p});var t=n(84770),l=n.n(t);let a={randomUUID:l().randomUUID},r=new Uint8Array(256),i=r.length,d=[];for(let e=0;e<256;++e)d.push((e+256).toString(16).slice(1));let p=function(e,o,n){if(a.randomUUID&&!o&&!e)return a.randomUUID();let t=(e=e||{}).random||(e.rng||function(){return i>r.length-16&&(l().randomFillSync(r),i=0),r.slice(i,i+=16)})();if(t[6]=15&t[6]|64,t[8]=63&t[8]|128,o){n=n||0;for(let e=0;e<16;++e)o[n+e]=t[e];return o}return function(e,o=0){return d[e[o+0]]+d[e[o+1]]+d[e[o+2]]+d[e[o+3]]+"-"+d[e[o+4]]+d[e[o+5]]+"-"+d[e[o+6]]+d[e[o+7]]+"-"+d[e[o+8]]+d[e[o+9]]+"-"+d[e[o+10]]+d[e[o+11]]+d[e[o+12]]+d[e[o+13]]+d[e[o+14]]+d[e[o+15]]}(t)}},27663:(e,o,n)=>{n.d(o,{b:()=>t});let t="4.13.0"},75417:(e,o,n)=>{function t(e){return JSON.stringify(e).replace("<","\\u003c").replace(">","\\u003e").replace("&","\\u0026").replace("'","\\u0027")}n.d(o,{ApolloServerPluginLandingPageLocalDefault:()=>p,ApolloServerPluginLandingPageProductionDefault:()=>c});let l=(e,o,n,l)=>{let a={displayOptions:{},persistExplorerState:!1,runTelemetry:!0,..."boolean"==typeof o.embed?{}:o.embed},r={graphRef:o.graphRef,target:"#embeddableExplorer",initialState:{..."document"in o||"headers"in o||"variables"in o?{document:o.document,headers:o.headers,variables:o.variables}:{},..."collectionId"in o?{collectionId:o.collectionId,operationId:o.operationId}:{},displayOptions:{...a.displayOptions}},persistExplorerState:a.persistExplorerState,includeCookies:o.includeCookies,runtime:n,runTelemetry:a.runTelemetry,allowDynamicStyles:!1};return`
<div class="fallback">
  <h1>Welcome to Apollo Server</h1>
  <p>Apollo Explorer cannot be loaded; it appears that you might be offline.</p>
</div>
<style nonce=${l}>
  iframe {
    background-color: white;
    height: 100%;
    width: 100%;
    border: none;
  }
  #embeddableExplorer {
    width: 100vw;
    height: 100vh;
    position: absolute;
    top: 0;
  }
</style>
<div id="embeddableExplorer"></div>
<script nonce="${l}" src="https://embeddable-explorer.cdn.apollographql.com/${encodeURIComponent(e)}/embeddable-explorer.umd.production.min.js?runtime=${encodeURIComponent(n)}"></script>
<script nonce="${l}">
  var endpointUrl = window.location.href;
  var embeddedExplorerConfig = ${t(r)};
  new window.EmbeddedExplorer({
    ...embeddedExplorerConfig,
    endpointUrl,
  });
</script>
`},a=(e,o,n,l)=>{let a={runTelemetry:!0,endpointIsEditable:!1,initialState:{},..."boolean"==typeof o.embed?{}:o.embed??{}},r={target:"#embeddableSandbox",initialState:{..."document"in o||"headers"in o||"variables"in o?{document:o.document,variables:o.variables,headers:o.headers}:{},..."collectionId"in o?{collectionId:o.collectionId,operationId:o.operationId}:{},includeCookies:o.includeCookies,...a.initialState},hideCookieToggle:!1,endpointIsEditable:a.endpointIsEditable,runtime:n,runTelemetry:a.runTelemetry,allowDynamicStyles:!1};return`
<div class="fallback">
  <h1>Welcome to Apollo Server</h1>
  <p>Apollo Sandbox cannot be loaded; it appears that you might be offline.</p>
</div>
<style nonce=${l}>
  iframe {
    background-color: white;
    height: 100%;
    width: 100%;
    border: none;
  }
  #embeddableSandbox {
    width: 100vw;
    height: 100vh;
    position: absolute;
    top: 0;
  }
</style>
<div id="embeddableSandbox"></div>
<script nonce="${l}" src="https://embeddable-sandbox.cdn.apollographql.com/${encodeURIComponent(e)}/embeddable-sandbox.umd.production.min.js?runtime=${encodeURIComponent(n)}"></script>
<script nonce="${l}">
  var initialEndpoint = window.location.href;
  var embeddedSandboxConfig = ${t(r)};
  new window.EmbeddedSandbox(
    {
      ...embeddedSandboxConfig,
      initialEndpoint,
    }
  );
</script>
`};var r=n(27663),i=n(91486),d=n(9576);function p(e={}){let{version:o,__internal_apolloStudioEnv__:n,...t}={embed:!0,...e};return m(o,{isProd:!1,apolloStudioEnv:n,...t})}function c(e={}){let{version:o,__internal_apolloStudioEnv__:n,...t}=e;return m(o,{isProd:!0,apolloStudioEnv:n,...t})}let s=(e,o,n,t)=>{let l=JSON.stringify(encodeURIComponent(JSON.stringify(o)));return`
 <div class="fallback">
  <h1>Welcome to Apollo Server</h1>
  <p>The full landing page cannot be loaded; it appears that you might be offline.</p>
</div>
<script nonce="${t}">window.landingPage = ${l};</script>
<script nonce="${t}" src="https://apollo-server-landing-page.cdn.apollographql.com/${encodeURIComponent(e)}/static/js/main.js?runtime=${n}"></script>`};function m(e,o){let n=e??"v3",t=e??"v2",p=e??"_latest",c=`@apollo/server@${r.b}`;return{__internal_installed_implicitly__:!1,serverWillStart:async e=>(o.precomputedNonce&&e.logger.warn("The `precomputedNonce` landing page configuration option is deprecated. Removing this option is strictly an improvement to Apollo Server's landing page Content Security Policy (CSP) implementation for preventing XSS attacks."),{async renderLandingPage(){let e=encodeURIComponent(p);return{html:async function(){let r=o.precomputedNonce??(0,i.createHash)("sha256").update((0,d.Z)()).digest("hex"),m=`script-src 'self' 'nonce-${r}' https://apollo-server-landing-page.cdn.apollographql.com https://embeddable-sandbox.cdn.apollographql.com https://embeddable-explorer.cdn.apollographql.com`,h=`style-src 'nonce-${r}' https://apollo-server-landing-page.cdn.apollographql.com https://embeddable-sandbox.cdn.apollographql.com https://embeddable-explorer.cdn.apollographql.com https://fonts.googleapis.com`;return`
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta http-equiv="Content-Security-Policy" content="${m}; ${h}; img-src https://apollo-server-landing-page.cdn.apollographql.com; manifest-src https://apollo-server-landing-page.cdn.apollographql.com; frame-src https://explorer.embed.apollographql.com https://sandbox.embed.apollographql.com https://embed.apollo.local:3000" />
    <link
      rel="icon"
      href="https://apollo-server-landing-page.cdn.apollographql.com/${e}/assets/favicon.png"
    />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <link rel="preconnect" href="https://fonts.gstatic.com" />
    <link
      href="https://fonts.googleapis.com/css2?family=Source+Sans+Pro&display=swap"
      rel="stylesheet"
    />
    <meta name="theme-color" content="#000000" />
    <meta name="description" content="Apollo server landing page" />
    <link
      rel="apple-touch-icon"
      href="https://apollo-server-landing-page.cdn.apollographql.com/${e}/assets/favicon.png"
    />
    <link
      rel="manifest"
      href="https://apollo-server-landing-page.cdn.apollographql.com/${e}/manifest.json"
    />
    <title>Apollo Server</title>
  </head>
  <body>
    <noscript>You need to enable JavaScript to run this app.</noscript>
    <div id="react-root">
      <style nonce=${r}>
        body {
          margin: 0;
          overflow-x: hidden;
          overflow-y: hidden;
        }
        .fallback {
          opacity: 0;
          animation: fadeIn 1s 1s;
          animation-iteration-count: 1;
          animation-fill-mode: forwards;
          padding: 1em;
        }
        @keyframes fadeIn {
          0% {opacity:0;}
          100% {opacity:1; }
        }
      </style>
    ${o.embed?"graphRef"in o&&o.graphRef?l(n,o,c,r):"graphRef"in o?s(p,o,c,r):a(t,o,c,r):s(p,o,c,r)}
    </div>
  </body>
</html>
          `}}}})}}}};