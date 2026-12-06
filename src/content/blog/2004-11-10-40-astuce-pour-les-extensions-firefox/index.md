---
title: "Astuce pour les extensions firefox"
description: "Au moment de mettre à jour votre Firefox vers la version 1.0 un certains nombre d'extensions risque de se retrouver désactivées. Ca ne veut pas forcément…"
pubDate: "2004-11-10T11:48:00+01:00"
slug: "2004-11-10-40-astuce-pour-les-extensions-firefox"
categories: ["web"]
author: "aurel"
draft: false
wpId: 1324
legacyUrl: "https://blog.toutantic.net/2004-11-10-40-astuce-pour-les-extensions-firefox/"
---

Au moment de mettre à jour votre Firefox vers la version 1.0 un certains nombre d'extensions risque de se retrouver désactivées. Ca ne veut pas forcément dire qu'elle ne peut pas marcher. [blozinet nous explique comment faire revivre vos extensions favorites](http://blogzinet.free.fr/index.php?2004/11/06/413-passer-une-extension-incompatible-avec-le-dernier-firefox) si l'auteur n'a pas encore fait la mise à jour.

Si vous n'avez pas encore fait la mise à jour vous pouvez faire une action préventive. Allez dans le répertoire contenant votre profile mozilla \[[1](#pnote-40-1)\]

Dans les répertoires bizarres \[[2](#pnote-40-2)\] ouvrez tous les fichiers install.rdf et remplacez la ligne  
&lt;em:maxVersion&gt;x.x&lt;/em:maxVersion&gt;  
par  
&lt;em:maxVersion&gt;1.0+&lt;/em:maxVersion&gt;

#### Notes

\[[1](#rev-pnote-40-1)\] sous windows c'est quelque part par là C:\\Documents and Settings\\username\\Application Data\\Mozilla\\Firefox\\Profiles\\d3rft60b.default\\extensions\\

\[[2](#rev-pnote-40-2)\] {04352C84-9AC6-4d2f-A518-AB0962D62FA1} ...
