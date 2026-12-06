---
title: "Citation chirugicale avec greaseMonkey"
description: "Une idée de Martin Lessard, un gros bout de javascript trouvé sur le net, greaseMonkey... et je peux faire des liens pointant vers n'importe quelle partie…"
pubDate: "2005-06-01T22:39:00+02:00"
slug: "2005-06-01-167-citation-chirugicale-avec-greasemonkey"
categories: ["blog"]
author: "aurel"
draft: false
wpId: 1030
legacyUrl: "https://blog.toutantic.net/2005-06-01-167-citation-chirugicale-avec-greasemonkey/"
---

[Une idée de Martin Lessard](http://zeroseconde.blogspot.com/2005/05/citation-chirurgicale.html), [un gros bout de javascript trouvé sur le net](http://dev.lophty.com/ahoy/article.htm), [greaseMonkey](http://greasemonkey.mozdev.org/)... et je peux faire des liens pointant vers n'importe quelle partie d'une page web.

Bon le système est limité car il faut utiliser un navigateur de la famille mozilla, installer greaseMonkey et installer le script. Mais malgrès tout il me semble que ça mériterait bien d'être en standard dans les fonctions de tout navigateur qui se respecte...

Si vous voulez une démo sans rien installer et que vous utilisez mozilla vous pouvez aller sur la page [Everything Can be a Link with Mozilla's window.getSelection() Method and the W3C DOM Range API](http://dev.lophty.com/ahoy/index.htm).

Si vous voulez que ça marche avec n'importe quelle page:

- \- installez l'[extension greaseMonke](http://greasemonkey.mozdev.org/)y
- \- installez [le script ahoy](http://aurel.is.free.fr/ahoy/ahoy.user.js)

Rechargez une page, appuyez sur la touche "Alt" sélectionnez un bout de texte et relachez "Alt" la page se recharge. Le nouveau lien pointe vers votre sélection surlignée.

[Je me posais la question](http://zeroseconde.blogspot.com/2005/05/citation-chirurgicale.html?ahyAnchor=1.1&ahyParentNodeTagName=P&ahyParentNodeIndex=42&ahyChildIndex=0&ahySelectionStart=0&ahySelectionLength=292#ahoyanchor) dans les commentaires et ça marche...

Encore plus fort! Grâce au [compilateur greaseMonkey](http://www.letitblog.com/greasemonkey-compiler/) j'ai pu transformer ce script en extension firefox. Plus besoin d'installer greaseMonkey juste cette extension.

[Installer l'extension ahoy](http://aurel.is.free.fr/ahoy/ahoy-1.1.xpi)

Pour une raison qui m'échape cette extension refuse de s'installer directement. Il faut la télécharger puis l'ouvrir dans Firefox...
