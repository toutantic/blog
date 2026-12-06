---
title: "Comment alerter les utilisateurs d'Internet Explorer"
description: "Voici un très bon truc pour encourager un maximum de personnes à passer sous Firefox"
pubDate: "2004-11-20T11:05:00+01:00"
slug: "2004-11-20-52-comment-alerter-les-utilisateurs-dinternet-explorer"
categories: ["blog"]
author: "aurel"
draft: false
wpId: 946
legacyUrl: "https://blog.toutantic.net/2004-11-20-52-comment-alerter-les-utilisateurs-dinternet-explorer/"
---

Voici un [très bon truc pour encourager un maximum de personnes à passer sous Firefox](http://www.rakaz.nl/nucleus/index.php?itemid=24)

J'ai préparé ma propre version adaptée au contexte Français.

Copiez ce bout de code juste après la balise &lt;body&gt; de toutes vos pages... Et voilà, les utilisateurs d'IE verront un message d'avertissement, les autres rien du tout.

```html
<!--[if IE]> <style> div.message { 	background-color: #CC0000; 	color: white; 	padding: 10px 10px 10px 10px; 	margin: 0px 0px 0px 0px; 	font-family: Verdana, Arial, Helvetica, sans-serif; 	font-size: 0.7em; 	line-height: 160%; 	text-align:left; } div.message h1 { 	font-size: 100%; 	margin: 0px 0px 0px 0px; } div.message p { 	font-size: 100%; 	margin: 0px 0px 0px 0px; } div.message p a { 	float: right; 	margin-top: 17px; 	margin-left: 80px; } </style>  <div class='message'>    <h1>Il semblerait que vous utilisiez le navigateur Internet Explorer...</h1>     <p>       <a href='http://www.mozilla.org/products/firefox/'>         <img border="0" src='http://www.spreadfirefox.com/community/images/affiliates/Buttons/110x32/get.gif' alt='Get Firefox!' />       </a> Ce site s'appuie fortement sur les standards du web pour fonctionner, malheureusement Internet Explorer ne supporte pas totalement ces standards. Il  est donc possible que ce site ne s'affiche pas correctement . Nous vous recommandons de télécharger et d'essayer un navigateur respectant les standards tel que Mozilla Firefox.     </p>   </div> <![endif]-->
```

Après tout, les fonctions non standards d'IE peuvent avoir du bon. Il suffit de savoir les utiliser à bon escient.

Voici ce que cela donne sous IE pour mon site:
