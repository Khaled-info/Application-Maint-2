/* Projets de maintenance — application autonome (données : database_projets.js, pièces jointes : dossier Uploads) */
const TABLES = {
  Projet_Info: ["Id","Type","Systeme","Societe","Service","Description","Objectif","Etat","Avancement","Date_Projet","Echeance","Responsable","Responsable_2","Budget"],
  Details_Projet: ["Id","Id_Projet","Etape","Description","Objectif","Etat","Avancement","Responsable","Date_Debut","Date_Fin","CheminFichier","NomFichier","Budget"],
  Fichier: ["Id","Id_Projet","NomFichier","CheminFichier","DateEnregistrement"],
  Types: ["Id","Nom"], Systemes: ["Id","Nom","Type"], Societes: ["Id","Nom"], Services: ["Id","Nom"], Responsables: ["Id","Nom","Societe"]
};
const DATES = ["Date_Projet","Echeance","Date_Debut","Date_Fin","DateEnregistrement"];
const PARAMS = { Types: "Types", Systemes: "Systèmes", Societes: "Sociétés", Services: "Services", Responsables: "Responsables" };
const ETATS = ["Clôturé","En Cours","En Attente"];
const CLASSE = { "Clôturé": "closed", "En Cours": "progress", "En Attente": "pending" };
const COULEUR = { "Clôturé": "#22c55e", "En Cours": "#22d3ee", "En Attente": "#f5a524" };
const PALETTE = ["#0891b2","#f97316","#7c3aed","#f43f5e","#22c55e","#4f46e5","#c17d0d","#0d9488","#dc2626","#22d3ee"];
const NOMFICHIER = "database_projets.js", PREFIXE = "window.GESPRO_DATA=";

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const teinte = v => PALETTE[[...String(v ?? "")].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length];
const initiales = n => String(n || "").trim().split(/\s+/).map(p => p[0]).slice(0, 2).join("").toUpperCase();
const p2 = n => String(n).padStart(2, "0");
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const fmtDate = iso => iso ? new Date(iso.slice(0, 10) + "T00:00:00").toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const jours = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const enRetard = p => p.Echeance && p.Etat !== "Clôturé" && p.Echeance < aujourdhui();
const prochainId = l => Math.max(0, ...l.map(x => +x.Id)) + 1;
// Budget : restant = budget total du projet - somme des budgets des phases
const DEVISE = "DT";
const montant = v => (+v || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 }) + " " + DEVISE;
const arrondi = v => Math.round(v * 1000) / 1000;
const affecte = (id, base = BASE, sauf) => arrondi(base.Details_Projet.filter(d => d.Id_Projet === id && d.Id !== sauf).reduce((s, d) => s + (+d.Budget || 0), 0));
const restant = p => arrondi((+p.Budget || 0) - affecte(p.Id));
const texteRestant = p => +p.Budget ? `<span style="color:${restant(p) < 0 ? "#dc2626" : "#16a34a"};font-weight:600">${montant(restant(p))}</span>` : "—";

let BASE = structuredClone(window.GESPRO_DATA);
let DOSSIER = null, occupe = false;
let categorie = "all", societe = "all", tri = { cle: "Responsable", sens: 1 };
const filtre = { recherche: "", etat: "all", service: "all", resp: "all" };

/* ============ AFFICHAGE ============ */
const perimetre = () => BASE.Projet_Info.filter(p => (categorie === "all" || p.Type === categorie) && (societe === "all" || p.Societe === societe));
function projetsFiltres() {
  const q = filtre.recherche.toLowerCase();
  return perimetre().filter(p =>
    (filtre.etat === "all" || p.Etat === filtre.etat) && (filtre.service === "all" || p.Service === filtre.service) &&
    (filtre.resp === "all" || p.Responsable === filtre.resp || p.Responsable_2 === filtre.resp) &&
    (!q || [p.Type, p.Systeme, p.Societe, p.Service, p.Description, p.Objectif, p.Responsable, p.Responsable_2].join(" ").toLowerCase().includes(q))
  ).sort((a, b) => {
    const num = tri.cle === "Budget";
    const av = num ? +a.Budget || 0 : a[tri.cle], bv = num ? +b.Budget || 0 : b[tri.cle];
    return tri.sens * (typeof av === "number" ? av - bv : String(av || "~").localeCompare(String(bv || "~"), "fr"));
  });
}
function liste(select, valeurs, tous, actuel) {
  select.innerHTML = `<option value="all">${tous}</option>` + valeurs.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
  select.value = valeurs.includes(actuel) ? actuel : "all";
  return select.value;
}
const uniques = (l, k) => [...new Set(l.map(x => x[k]).filter(Boolean))].sort();
function anneau(svg, legende, groupes, total) {
  const C = 2 * Math.PI * 50; let pos = 0;
  svg.innerHTML = `<circle cx="60" cy="60" r="50" fill="none" stroke="#eef2f7" stroke-width="16"/>` + groupes.map(g => {
    const d = total ? g.n / total * C : 0, arc = `<circle cx="60" cy="60" r="50" fill="none" stroke="${g.couleur}" stroke-width="16" stroke-dasharray="${d} ${C - d}" stroke-dashoffset="${-pos}" transform="rotate(-90 60 60)"/>`;
    pos += d; return arc;
  }).join("") + `<text x="60" y="57" text-anchor="middle" font-weight="800" font-size="20" fill="#0f2038">${total}</text><text x="60" y="73" text-anchor="middle" font-size="8.5" fill="#8ba0bb">projets</text>`;
  legende.innerHTML = groupes.map(g => `<div class="legend-item"><span class="lab"><span class="dot" style="background:${g.couleur}"></span>${esc(g.nom)}</span><span class="val">${g.n} · ${total ? Math.round(g.n / total * 100) : 0}%</span></div>`).join("") || `<div class="bar-sub">Aucune donnée.</div>`;
}
function dessiner() {
  $("#vueBord").hidden = moduleActif !== "bord"; $("#vueParam").hidden = moduleActif !== "param";
  $("#mBord").classList.toggle("active", moduleActif === "bord"); $("#mParam").classList.toggle("active", moduleActif === "param");
  parametrage();
  const tabs = uniques([...BASE.Types.map(t => ({ n: t.Nom })), ...BASE.Projet_Info.map(p => ({ n: p.Type }))], "n");
  if (categorie !== "all" && !tabs.includes(categorie)) categorie = "all";
  societe = liste($("#societeFilter"), uniques([...BASE.Societes.map(s => ({ n: s.Nom })), ...BASE.Projet_Info.map(p => ({ n: p.Societe }))], "n"), "Toutes les sociétés", societe);
  const parSociete = BASE.Projet_Info.filter(p => societe === "all" || p.Societe === societe);
  $("#catTabs").innerHTML = ["all", ...tabs].map(t => `<button class="cat-tab ${t === categorie ? "active" : ""}" data-act="categorie" data-v="${esc(t)}"><span class="cat-tab-lbl">${t === "all" ? "📊 Tous les projets" : "🛠️ " + esc(t)}</span><span class="cat-tab-count">${t === "all" ? parSociete.length : parSociete.filter(p => p.Type === t).length}</span></button>`).join("");

  const data = perimetre(), total = data.length;
  const nb = Object.fromEntries(ETATS.map(e => [e, data.filter(p => p.Etat === e).length]));
  $("#portfolioCount").textContent = total + " projet(s)";
  $("#kpiClosed").textContent = nb["Clôturé"]; $("#kpiProgress").textContent = nb["En Cours"]; $("#kpiPending").textContent = nb["En Attente"];
  $("#kpiLate").textContent = data.filter(enRetard).length;
  const moyenne = total ? data.reduce((s, p) => s + p.Avancement, 0) / total : 0;
  $("#ringNum").textContent = Math.round(moyenne) + "%";
  $("#ringValue").style.strokeDashoffset = 2 * Math.PI * 80 * (1 - moyenne / 100);
  $("#heroDesc").textContent = total ? `${total} projet(s) : ${nb["Clôturé"]} clôturé(s), ${nb["En Cours"]} en cours et ${nb["En Attente"]} en attente.` : "Aucun projet pour le moment. Commencez par le module « Paramétrage » (sociétés, types, systèmes, services, responsables), puis « Ajouter un projet ».";

  const avec = data.filter(p => +p.Budget), somme = f => arrondi(avec.reduce((s, p) => s + f(p), 0));
  $("#budgetTotal").textContent = montant(somme(p => +p.Budget));
  $("#budgetAffecte").textContent = montant(somme(p => affecte(p.Id)));
  $("#budgetRestant").textContent = montant(somme(restant));

  $("#donutSub").textContent = total + " projets au total";
  anneau($("#donutSvg"), $("#donutLegend"), ETATS.map(e => ({ nom: e, n: nb[e], couleur: COULEUR[e] })), total);
  const socs = uniques(data, "Societe");
  $("#socSub").textContent = socs.length + " société(s)";
  anneau($("#socSvg"), $("#socLegend"), socs.map(s => ({ nom: s, n: data.filter(p => p.Societe === s).length, couleur: teinte(s) })), total);

  $("#respBars").innerHTML = uniques(data, "Responsable").map(r => {
    const l = data.filter(p => p.Responsable === r), m = Math.round(l.reduce((s, p) => s + p.Avancement, 0) / l.length);
    return `<div class="bar-row"><div class="bar-top"><span class="name">${esc(r)}</span><span class="pct">${m}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${m}%"></div></div><div class="bar-sub">${l.length} projet(s)</div></div>`;
  }).join("") || `<div class="bar-sub">Aucun projet.</div>`;
  $("#natureList").innerHTML = uniques(data, "Systeme").map(s => ({ s, l: data.filter(p => p.Systeme === s) })).sort((a, b) => b.l.length - a.l.length).map((g, i) =>
    `<div class="nature-item"><span class="idx">${p2(i + 1)}</span><span class="name" title="${esc(g.s)}">${esc(g.s)}</span><span class="nature-stats">${ETATS.map(e => `<span class="stat-badge" style="color:${COULEUR[e]}" title="${e}"><span class="stat-dot" style="background:${COULEUR[e]}"></span>${g.l.filter(p => p.Etat === e).length}</span>`).join("")}</span><span class="cnt">${g.l.length}</span></div>`
  ).join("") || `<div class="bar-sub">Aucun projet.</div>`;

  liste($("#statusFilter"), ETATS, "Tous les états", filtre.etat);
  filtre.service = liste($("#serviceFilter"), uniques(data, "Service"), "Tous les services", filtre.service);
  filtre.resp = liste($("#respFilter"), [...new Set([...uniques(data, "Responsable"), ...uniques(data, "Responsable_2")])].sort(), "Tous les responsables", filtre.resp);
  tableau();
}
const COLONNES = [["Type","Type"],["Systeme","Système"],["Societe","Société"],["Service","Service"],["","Description"],["","Objectif"],["Etat","État"],["Avancement","Avancement"],["Budget","Budget / Restant"],["Date_Projet","Date projet"],["Echeance","Échéance"],["Responsable","Responsable"],["","Actions"]];
const avatar = n => n ? `<div class="resp-wrap"><span class="avatar" style="background:${teinte(n)}">${esc(initiales(n))}</span>${esc(n)}</div>` : "";
const progression = (etat, v) => `<div class="prog-cell"><div class="prog-track"><div class="prog-fill ${CLASSE[etat]}" style="width:${v}%"></div></div><span class="prog-pct">${v}%</span></div>`;
const badge = etat => `<span class="badge ${CLASSE[etat]}"><span class="dot"></span>${esc(etat)}</span>`;
function tableau() {
  $("#entete").innerHTML = COLONNES.map(([k, t]) => k ? `<th data-act="trier" data-v="${k}" class="${tri.cle === k ? "active" : ""}">${t} <span class="arrow">${tri.cle === k && tri.sens < 0 ? "▼" : "▲"}</span></th>` : `<th>${t}</th>`).join("");
  const l = projetsFiltres();
  $("#resultCount").textContent = l.length + " projet(s) affiché(s)";
  $("#emptyState").style.display = l.length ? "none" : "block";
  $("#tableBody").innerHTML = l.map(p => {
    const classeEch = !p.Echeance ? "none" : p.Etat === "Clôturé" ? "" : enRetard(p) ? "overdue" : jours(aujourdhui(), p.Echeance) <= 30 ? "soon" : "";
    const nbF = BASE.Fichier.filter(f => f.Id_Projet === p.Id).length, nbP = BASE.Details_Projet.filter(d => d.Id_Projet === p.Id).length;
    return `<tr><td><span class="cat-badge" style="background:${teinte(p.Type)}1f;color:${teinte(p.Type)}"><span class="dot" style="background:${teinte(p.Type)}"></span>${esc(p.Type)}</span></td>
      <td class="nature-cell">${esc(p.Systeme)}</td><td>${esc(p.Societe) || "—"}</td><td>${esc(p.Service)}</td><td class="desc-cell">${esc(p.Description)}</td><td class="desc-cell">${esc(p.Objectif) || "—"}</td>
      <td>${badge(p.Etat)}</td><td>${progression(p.Etat, p.Avancement)}</td><td>${+p.Budget ? montant(p.Budget) : "—"}<div class="bar-sub">Restant : ${texteRestant(p)}</div></td><td><span class="due-cell">${fmtDate(p.Date_Projet)}</span></td><td><span class="due-cell ${classeEch}">${fmtDate(p.Echeance)}</span></td>
      <td class="resp-cell">${avatar(p.Responsable)}${avatar(p.Responsable_2)}</td>
      <td><div class="actions-cell" style="flex-wrap:wrap"><button class="edit-btn" data-act="projet" data-id="${p.Id}">Modifier</button><button class="file-btn" data-act="fichiers" data-id="${p.Id}">📁 ${nbF}</button><button class="file-btn" data-act="phases" data-id="${p.Id}">📋 ${nbP}</button><button class="delete-file-btn" data-act="supprimerProjet" data-id="${p.Id}" title="Supprimer le projet">🗑️</button></div></td></tr>`;
  }).join("");
}

/* ============ FENÊTRES ============ */
function modale(niveau, tag, titre, corps, pied, largeur) {
  fermer(niveau);
  const m = document.createElement("div");
  m.className = "modal-overlay open"; m.id = "modale" + niveau; m.style.zIndex = 100 + niveau;
  m.innerHTML = `<div class="modal-card" ${largeur ? `style="max-width:${largeur}px"` : ""}><div class="modal-head"><div><div class="tag">// ${tag}</div><h3>${titre}</h3></div><button class="modal-close" data-act="fermer" data-v="${niveau}">✕</button></div><div class="modal-body"><div class="form-error"></div>${corps}</div><div class="modal-foot">${pied}</div></div>`;
  $("#modales").appendChild(m);
  return m;
}
const fermer = n => $("#modale" + n)?.remove();
function erreur(msg) {
  const e = [...document.querySelectorAll(".modal-overlay .form-error")].at(-1);
  if (!e) return alert(msg);
  e.textContent = msg; e.classList.add("show"); e.scrollIntoView({ block: "nearest" });
}
const champ = (label, html, plein) => `<div class="form-field ${plein ? "full" : ""}"><label>${label}</label>${html}</div>`;
const texte = (name, v, type = "text") => `<input type="${type}" name="${name}" value="${esc(v)}">`;
const zone = (name, v) => `<textarea name="${name}">${esc(v)}</textarea>`;
const choix = (name, valeurs, v, vide = "— Sélectionner —") => `<select name="${name}">${vide === null ? "" : `<option value="">${vide}</option>`}${[...new Set([...valeurs, v].filter(Boolean))].map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
const boutons = (niveau, id) => `<button class="btn-secondary" data-act="fermer" data-v="${niveau}">Annuler</button><button class="export-btn" type="submit" form="${id}">Enregistrer</button>`;
const soumettre = (m, f) => m.querySelector("form").onsubmit = async e => {
  e.preventDefault();
  const b = m.querySelector('[type="submit"]'); if (b.disabled) return;
  b.disabled = true; await f(new FormData(e.target)); b.disabled = false;
};
const valeurs = fd => Object.fromEntries([...fd].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, v.trim()]));
const fichiersDe = (fd, nom) => fd.getAll(nom).filter(f => f && f.size > 0);
const noms = t => BASE[t].map(x => x.Nom);
const respDe = soc => BASE.Responsables.filter(r => !r.Societe || !soc || r.Societe === soc).map(r => r.Nom);

function formProjet(id) {
  const p = BASE.Projet_Info.find(x => x.Id === id) || { Etat: "En Cours", Avancement: 0, Date_Projet: aujourdhui(), Societe: societe === "all" ? "" : societe, Type: categorie === "all" ? noms("Types")[0] : categorie };
  const systemes = type => BASE.Systemes.filter(s => !s.Type || s.Type === type).map(s => s.Nom);
  const m = modale(1, id ? "Modification" : "Nouveau projet", id ? "Modifier le projet" : "Ajouter un projet au registre",
    `<form id="fProjet"><div class="form-grid">
      ${champ("Type *", choix("Type", noms("Types"), p.Type))}${champ("Système *", choix("Systeme", systemes(p.Type), p.Systeme))}
      ${champ("Société", choix("Societe", noms("Societes"), p.Societe))}${champ("Service *", choix("Service", noms("Services"), p.Service))}
      ${champ("Description *", zone("Description", p.Description), true)}${champ("Objectif", zone("Objectif", p.Objectif), true)}
      ${champ("État", choix("Etat", ETATS, p.Etat, null))}${champ("Avancement (calculé selon les phases)", `<input value="${p.Avancement}%" disabled>`)}
      ${champ(`Budget total (${DEVISE}) *`, `<input type="number" name="Budget" min="0" step="0.001" value="${esc(p.Budget)}">`, true)}
      ${champ("Date projet", texte("Date_Projet", p.Date_Projet, "date"))}${champ("Échéance", texte("Echeance", p.Echeance, "date"))}
      ${champ("Responsable *", choix("Responsable", respDe(p.Societe), p.Responsable))}${champ("Responsable 2 (optionnel)", choix("Responsable_2", respDe(p.Societe), p.Responsable_2, "— Aucun —"))}
      ${champ("📎 Pièce(s) jointe(s)", `<input type="file" name="meFichiers" multiple>`, true)}
    </div></form>`, boutons(1, "fProjet"));
  const f = m.querySelector("form");
  const remplir = (nom, l, vide) => { const s = f.elements[nom], v = l.includes(s.value) ? s.value : ""; s.outerHTML = choix(nom, l, v, vide); };
  f.addEventListener("change", e => {
    if (e.target.name === "Type") remplir("Systeme", systemes(e.target.value));
    if (e.target.name === "Societe") { remplir("Responsable", respDe(e.target.value)); remplir("Responsable_2", respDe(e.target.value), "— Aucun —"); }
  });
  soumettre(m, async fd => { if (await enregistrerProjet(id, valeurs(fd), fichiersDe(fd, "meFichiers"))) fermer(1); });
}
function modaleFichiers(id) {
  const l = BASE.Fichier.filter(f => f.Id_Projet === id);
  const m = modale(1, "Documents rattachés", "Pièces jointes du projet",
    `<ul class="file-list">${l.map(f => `<li class="file-item"><div class="file-info"><span class="file-name">📄 ${esc(f.NomFichier)}</span><span class="file-date">Ajouté le ${fmtDate(f.DateEnregistrement)}</span></div><div class="tools"><a class="file-btn" href="${encodeURI(f.CheminFichier)}" download="${esc(f.NomFichier)}" target="_blank">Télécharger</a><button class="delete-file-btn" data-act="supprimerFichier" data-id="${f.Id}" data-v="${id}">🗑️ Supprimer</button></div></li>`).join("") || `<li class="empty-state">Aucune pièce jointe.</li>`}</ul>
     <form id="fAjout"><div class="form-field"><label>Ajouter des fichiers</label><input type="file" name="meFichiers" multiple></div></form>`,
    `<button class="btn-secondary" data-act="fermer" data-v="1">Fermer</button><button class="export-btn" type="submit" form="fAjout">Ajouter</button>`);
  soumettre(m, async fd => { if (await ajouterFichiers(id, fichiersDe(fd, "meFichiers"))) modaleFichiers(id); });
}
function modalePhases(id) {
  const l = BASE.Details_Projet.filter(d => d.Id_Projet === id);
  const p = BASE.Projet_Info.find(x => x.Id === id);
  modale(1, "Suivi détaillé", "Phases du projet",
    `<div class="file-item" style="flex-wrap:wrap;gap:12px;margin-bottom:14px"><span>Budget total : <b>${+p.Budget ? montant(p.Budget) : "non défini"}</b></span><span>Affecté aux phases : <b>${montant(affecte(id))}</b></span><span>Restant : ${texteRestant(p)}</span></div>` +
    `<div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="add-btn" data-act="phase" data-v="${id}">+ Ajouter une phase</button></div>` +
    (l.map(d => {
      const n = d.Date_Debut && d.Date_Fin ? jours(d.Date_Debut, d.Date_Fin) + 1 : 0;
      return `<div class="file-item" style="flex-direction:column;align-items:stretch;gap:10px"><div style="display:flex;justify-content:space-between"><span class="file-name">🧩 ${esc(d.Etape)}</span>${badge(d.Etat)}</div><div class="bar-sub" style="font-size:12.5px">${esc(d.Description)}</div>${progression(d.Etat, d.Avancement)}
        <div style="display:flex;justify-content:space-between;font-size:11.5px"><span>👤 ${esc(d.Responsable) || "—"}</span><span>💰 <b>${montant(d.Budget)}</b></span><span>${fmtDate(d.Date_Debut)} → ${fmtDate(d.Date_Fin)} ${n > 0 ? `(${n} j)` : ""}</span></div>
        ${d.CheminFichier ? `<a href="${encodeURI(d.CheminFichier)}" download="${esc(d.NomFichier)}" target="_blank">📎 ${esc(d.NomFichier)}</a>` : ""}
        <div class="actions-cell" style="justify-content:flex-end"><button class="edit-btn" data-act="phase" data-v="${id}" data-id="${d.Id}">Modifier</button><button class="delete-file-btn" data-act="supprimerPhase" data-v="${id}" data-id="${d.Id}">🗑️ Supprimer</button></div></div>`;
    }).join("") || `<div class="empty-state">Aucune phase enregistrée pour ce projet.</div>`),
    `<button class="btn-secondary" data-act="fermer" data-v="1">Fermer</button>`, 900);
}
function formPhase(idProjet, id) {
  const d = BASE.Details_Projet.find(x => x.Id === id) || { Etat: "En Cours", Avancement: 0 };
  const projet = BASE.Projet_Info.find(p => p.Id === idProjet);
  const m = modale(2, id ? "Modification" : "Nouvelle phase", id ? "Modifier la phase" : "Ajouter une phase",
    `<form id="fPhase"><div class="form-grid">
      ${champ("Étape *", texte("Etape", d.Etape))}${champ("Responsable *", choix("Responsable", respDe(projet?.Societe), d.Responsable))}
      ${champ("Description *", zone("Description", d.Description), true)}${champ("Objectif *", zone("Objectif", d.Objectif), true)}
      ${champ("État *", choix("Etat", ETATS, d.Etat, null))}${champ("Avancement *", `<div class="range-row"><input type="range" name="Avancement" min="0" max="100" value="${d.Avancement}" oninput="this.nextElementSibling.textContent=this.value+'%'"><span class="range-val">${d.Avancement}%</span></div>`)}
      ${champ(`Budget de la phase (${DEVISE}) *`, `<input type="number" name="Budget" min="0" step="0.001" value="${esc(d.Budget)}">` + (+projet?.Budget ? `<div class="bar-sub">Disponible : ${montant(+projet.Budget - affecte(idProjet, BASE, id))}</div>` : ""), true)}
      ${champ("Date début *", texte("Date_Debut", d.Date_Debut, "date"))}${champ("Date fin *", texte("Date_Fin", d.Date_Fin, "date"))}
      ${champ("📎 Pièce jointe " + (d.CheminFichier ? "(laisser vide pour conserver « " + esc(d.NomFichier) + " »)" : "*"), `<input type="file" name="fichierPhase">`, true)}
    </div></form>`, boutons(2, "fPhase"));
  soumettre(m, async fd => { if (await enregistrerPhase(idProjet, id, valeurs(fd), fichiersDe(fd, "fichierPhase")[0])) { fermer(2); modalePhases(idProjet); } });
}
/* ============ MODULE PARAMÉTRAGE ============ */
let moduleActif = "bord";
const LISTES = {
  Societes: { titre: "Sociétés", un: "une société" },
  Types: { titre: "Types", un: "un type" },
  Systemes: { titre: "Systèmes", un: "un système", lien: ["Type", "Types", "Type"] },
  Services: { titre: "Services", un: "un service" },
  Responsables: { titre: "Responsables", un: "un responsable", lien: ["Societe", "Societes", "Société"] }
};
// Endroits où un élément est utilisé : [ligne, colonne]
function usages(base, t, x) {
  const P = base.Projet_Info, de = (l, c) => l.filter(y => y[c] === x.Nom).map(y => [y, c]);
  if (t === "Types") return [...de(P, "Type"), ...de(base.Systemes, "Type")];
  if (t === "Systemes") return de(P, "Systeme").filter(([p]) => !x.Type || p.Type === x.Type);
  if (t === "Societes") return [...de(P, "Societe"), ...de(base.Responsables, "Societe")];
  if (t === "Services") return de(P, "Service");
  return [...de(P, "Responsable"), ...de(P, "Responsable_2"), ...de(base.Details_Projet, "Responsable")];
}
function parametrage() {
  $("#vueParam").innerHTML = `<div class="shell"><div class="param-grid">` + Object.entries(LISTES).map(([t, L]) => {
    const l = [...BASE[t]].sort((a, b) => a.Nom.localeCompare(b.Nom, "fr"));
    return `<section class="card"><div class="card-head"><div><h3>${L.titre}</h3><div class="sub">${l.length} élément(s)</div></div><button class="add-btn" data-act="param" data-v="${t}">+ Ajouter</button></div>
      <table class="liste-param"><thead><tr><th>Nom</th>${L.lien ? `<th>${L.lien[2]}</th>` : ""}<th>Utilisé</th><th></th></tr></thead><tbody>${l.map(x => `<tr><td>${esc(x.Nom)}</td>${L.lien ? `<td>${esc(x[L.lien[0]]) || "Tous"}</td>` : ""}<td>${usages(BASE, t, x).length}</td>
        <td style="text-align:right;white-space:nowrap"><button class="file-btn" data-act="param" data-v="${t}" data-id="${x.Id}" title="Modifier">✏️</button> <button class="delete-file-btn" data-act="supprimerParam" data-v="${t}" data-id="${x.Id}" title="Supprimer">🗑️</button></td></tr>`).join("") || `<tr><td colspan="4">Liste vide</td></tr>`}</tbody></table></section>`;
  }).join("") + `</div></div>`;
}
function formParam(t, id) {
  const L = LISTES[t], x = BASE[t].find(y => y.Id === id) || {};
  const m = modale(1, "Paramétrage", (id ? "Modifier " : "Ajouter ") + L.un,
    `<form id="fParam"><div class="form-grid">${champ("Nom *", texte("Nom", x.Nom))}${L.lien ? champ(L.lien[2], choix(L.lien[0], noms(L.lien[1]), x[L.lien[0]], "— Tous —")) : ""}</div></form>`, boutons(1, "fParam"));
  m.querySelector("input").focus();
  soumettre(m, async fd => { if (await enregistrerParam(t, id, valeurs(fd))) fermer(1); });
}

/* ============ EXCEL ============ */
function classeur(base) {
  const wb = XLSX.utils.book_new();
  for (const [t, cols] of Object.entries(TABLES)) {
    const ws = XLSX.utils.aoa_to_sheet([cols, ...base[t].map(l => cols.map(c => l[c] === "" ? null : l[c]))]);
    ws["!cols"] = cols.map(c => ({ wch: ["Description","Objectif","CheminFichier"].includes(c) ? 50 : 18 }));
    XLSX.utils.book_append_sheet(wb, ws, t);
  }
  return XLSX.write(wb, { type: "array", bookType: "xlsx" });
}
function lire(tampon) {
  const wb = XLSX.read(tampon), base = {};
  for (const [t, cols] of Object.entries(TABLES)) {
    if (!wb.Sheets[t]) throw new Error("Feuille manquante : " + t);
    base[t] = XLSX.utils.sheet_to_json(wb.Sheets[t], { defval: "" }).filter(l => l.Id !== "").map(l => Object.fromEntries(cols.map(c => {
      let v = l[c] ?? "";
      if (v === "NULL") v = "";
      if (DATES.includes(c) && typeof v === "number") v = new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
      if (["Id","Id_Projet","Avancement"].includes(c)) v = Number(String(v).replace(",", ".")) || 0;
      if (c === "Budget") v = Number(String(v).replace(/\s/g, "").replace(",", ".")) || 0;
      if (c === "Etat") v = /^cl/i.test(v) ? "Clôturé" : /cours/i.test(v) ? "En Cours" : "En Attente";
      return [c, v];
    })));
  }
  return base;
}
const telecharger = (contenu, nom) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([contenu])); a.download = nom; a.click(); };
function exporter() {
  const data = projetsFiltres().map(p => ({ "Type": p.Type, "Système": p.Systeme, "Société": p.Societe, "Service": p.Service, "Description": p.Description, "Objectif": p.Objectif, "État": p.Etat, "Avancement": p.Avancement + "%", "Budget total": +p.Budget || 0, "Budget affecté": affecte(p.Id), "Budget restant": +p.Budget ? restant(p) : "", "Date projet": fmtDate(p.Date_Projet), "Échéance": fmtDate(p.Echeance), "Responsable": p.Responsable, "Responsable 2": p.Responsable_2 || "—" }));
  const ws = XLSX.utils.json_to_sheet(data), wb = XLSX.utils.book_new();
  ws["!cols"] = [14,26,18,18,50,50,12,12,16,16,16,14,14,20,20].map(wch => ({ wch }));
  XLSX.utils.book_append_sheet(wb, ws, "Projets");
  XLSX.writeFile(wb, `registre-projets-${aujourdhui()}.xlsx`);
}

/* ============ ACCÈS AU DOSSIER ============ */
const idb = (mode, fn) => new Promise((ok, ko) => {
  const r = indexedDB.open("gespro_maintenance", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onerror = () => ko(r.error);
  r.onsuccess = () => { try { const t = r.result.transaction("k", mode), q = fn(t.objectStore("k")); t.oncomplete = () => ok(q.result); t.onerror = () => ko(t.error); } catch (e) { ko(e); } };
});
async function acces() {
  if (!window.showDirectoryPicker) { erreur("Pour enregistrer, ouvrez l’application avec Microsoft Edge ou Google Chrome."); return false; }
  try {
    if (DOSSIER && (await DOSSIER.queryPermission({ mode: "readwrite" }) === "granted" || await DOSSIER.requestPermission({ mode: "readwrite" }) === "granted")) return true;
    alert("Pour enregistrer, sélectionnez le DOSSIER de l’application (celui qui contient " + NOMFICHIER + "). À faire une seule fois.");
    const d = await showDirectoryPicker({ mode: "readwrite" });
    try { await d.getFileHandle(NOMFICHIER); } catch (e) { alert("Ce dossier ne contient pas " + NOMFICHIER + "."); return false; }
    DOSSIER = d;
    try { await idb("readwrite", s => s.put(d, "dossier")); } catch (e) {}
    return true;
  } catch (e) { return false; }
}
const lireTexte = async nom => (await (await DOSSIER.getFileHandle(nom)).getFile()).text();
async function ecrire(dossier, nom, contenu) {
  const w = await (await dossier.getFileHandle(nom, { create: true })).createWritable();
  try { await w.write(contenu); await w.close(); } catch (e) { try { await w.abort(); } catch (_) {} throw e; }
}
function analyser(txt) {
  const i = txt.indexOf(PREFIXE); if (i < 0) throw new Error("base non reconnue");
  return JSON.parse(txt.slice(i + PREFIXE.length).replace(/;\s*$/, ""));
}
async function actualiser() {
  try {
    if (DOSSIER && await DOSSIER.queryPermission({ mode: "readwrite" }) === "granted") {
      const lu = analyser(await lireTexte(NOMFICHIER));
      if (JSON.stringify(lu) !== JSON.stringify(BASE)) { BASE = lu; dessiner(); }
      $("#etatFichier").textContent = "● " + NOMFICHIER + " · actualisé à " + new Date().toLocaleTimeString("fr-FR");
    } else $("#etatFichier").textContent = "● Données chargées à l’ouverture de la page";
    return true;
  } catch (e) { $("#etatFichier").textContent = "Lecture impossible : " + e.message; return false; }
}
async function sousDossier(chemin) {
  let d = DOSSIER;
  for (const n of chemin) d = await d.getDirectoryHandle(n, { create: true });
  return d;
}
async function supprimerDuDisque(chemin) {
  if (!/^Uploads\/(Projets|Phases)\//.test(chemin || "")) return;
  const parts = chemin.split("/"), nom = parts.pop();
  try { await (await sousDossier(parts)).removeEntry(nom); } catch (e) {}
}

/* ============ ÉCRITURE : on repart toujours du contenu actuel du fichier ============ */
async function transaction(modifier) {
  if (occupe) return false;
  occupe = true;
  const ajoutes = [], retires = [];
  // Copie une pièce jointe dans Uploads/<dossier>/ avec un nom unique
  const joindre = async (file, dossier) => {
    const propre = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "_"), unique = crypto.randomUUID() + "_" + propre;
    await ecrire(await sousDossier(["Uploads", dossier]), unique, file);
    const chemin = `Uploads/${dossier}/${unique}`; ajoutes.push(chemin);
    return { NomFichier: file.name, CheminFichier: chemin };
  };
  try {
    if (!await acces() || !await actualiser()) return false;
    const base = structuredClone(BASE);
    const msg = await modifier(base, joindre, c => retires.push(c));
    if (msg) { erreur(msg); return false; }
    try { await ecrire(DOSSIER, "database_projets_sauvegarde.js", await lireTexte(NOMFICHIER)); } catch (e) {}
    await ecrire(DOSSIER, NOMFICHIER, PREFIXE + JSON.stringify(base) + ";\n");
    BASE = base;
    for (const c of retires) await supprimerDuDisque(c);
    dessiner();
    return true;
  } catch (e) {
    for (const c of ajoutes) await supprimerDuDisque(c);
    erreur("Enregistrement impossible : " + e.message);
    return false;
  } finally { occupe = false; }
}
// Avancement du projet = Σ(avancement phase × durée en jours) / Σ(durées) ; phase sans dates = 1 jour
function recalculer(base, idProjet) {
  let poids = 0, total = 0;
  for (const d of base.Details_Projet.filter(x => x.Id_Projet === idProjet)) {
    const n = d.Date_Debut && d.Date_Fin ? Math.max(1, jours(d.Date_Debut, d.Date_Fin) + 1) : 1;
    poids += n; total += d.Avancement * n;
  }
  const p = base.Projet_Info.find(x => x.Id === idProjet);
  if (p) p.Avancement = poids ? Math.round(total / poids) : 0;
}
async function joindreAuProjet(base, joindre, idProjet, files) {
  for (const f of files) base.Fichier.push({ Id: prochainId(base.Fichier), Id_Projet: idProjet, ...await joindre(f, "Projets"), DateEnregistrement: aujourdhui() });
}
function enregistrerProjet(id, v, files) {
  if (!v.Type || !v.Systeme || !v.Service || !v.Description || !v.Responsable) return erreur("Merci de remplir les champs obligatoires : Type, Système, Service, Description, Responsable."), false;
  if (!v.Budget || +v.Budget < 0) return erreur("Merci de saisir le budget total du projet."), false;
  if (v.Date_Projet && v.Echeance && v.Echeance < v.Date_Projet) return erreur("L’échéance ne peut pas précéder la date du projet."), false;
  return transaction(async (base, joindre) => {
    let p = base.Projet_Info.find(x => x.Id === id);
    if (id && !p) return "Projet introuvable.";
    if (p && +v.Budget && affecte(id, base) > +v.Budget) return `Le budget total est inférieur au budget déjà affecté aux phases (${montant(affecte(id, base))}).`;
    if (!p) { p = { Id: prochainId(base.Projet_Info), Avancement: 0 }; base.Projet_Info.push(p); }
    for (const c of TABLES.Projet_Info) if (c !== "Id" && c !== "Avancement") p[c] = v[c] ?? "";
    p.Budget = Number(v.Budget) || 0;
    await joindreAuProjet(base, joindre, p.Id, files);
  });
}
function ajouterFichiers(id, files) {
  if (!files.length) return erreur("Choisissez au moins un fichier."), false;
  return transaction(async (base, joindre) => {
    if (!base.Projet_Info.some(p => p.Id === id)) return "Projet introuvable.";
    await joindreAuProjet(base, joindre, id, files);
  });
}
function enregistrerPhase(idProjet, id, v, file) {
  if (["Etape","Responsable","Description","Objectif","Etat","Date_Debut","Date_Fin","Budget"].some(c => !v[c])) return erreur("Merci de remplir tous les champs obligatoires."), false;
  if (v.Date_Fin < v.Date_Debut) return erreur("La date de fin ne peut pas être antérieure à la date de début."), false;
  return transaction(async (base, joindre, retirer) => {
    if (!base.Projet_Info.some(p => p.Id === idProjet)) return "Projet introuvable.";
    let d = base.Details_Projet.find(x => x.Id === id);
    if (id && !d) return "Phase introuvable.";
    const total = +base.Projet_Info.find(x => x.Id === idProjet).Budget || 0, dispo = arrondi(total - affecte(idProjet, base, id));
    if (+v.Budget < 0) return "Le budget ne peut pas être négatif.";
    if (total && +v.Budget > dispo) return `Budget dépassé : il reste ${montant(dispo)} à affecter sur ce projet.`;
    if (!d && !file) return "Merci de joindre un fichier pour cette phase.";
    if (!d) { d = { Id: prochainId(base.Details_Projet), Id_Projet: idProjet, CheminFichier: "", NomFichier: "" }; base.Details_Projet.push(d); }
    for (const c of ["Etape","Description","Objectif","Etat","Responsable","Date_Debut","Date_Fin"]) d[c] = v[c];
    d.Avancement = Number(v.Avancement) || 0;
    d.Budget = Number(v.Budget) || 0;
    if (file) { if (d.CheminFichier) retirer(d.CheminFichier); Object.assign(d, await joindre(file, "Phases")); }
    recalculer(base, idProjet);
  });
}
const supprimerPhase = (idProjet, id) => confirm("Supprimer définitivement cette phase ?") && transaction((base, _, retirer) => {
  const i = base.Details_Projet.findIndex(x => x.Id === id); if (i < 0) return "Phase introuvable.";
  retirer(base.Details_Projet.splice(i, 1)[0].CheminFichier);
  recalculer(base, idProjet);
});
const supprimerFichier = id => confirm("Supprimer définitivement cette pièce jointe ?") && transaction((base, _, retirer) => {
  const i = base.Fichier.findIndex(x => x.Id === id); if (i < 0) return "Fichier introuvable.";
  retirer(base.Fichier.splice(i, 1)[0].CheminFichier);
});
const supprimerProjet = id => confirm("Supprimer ce projet, ses phases et ses pièces jointes ?") && transaction((base, _, retirer) => {
  for (const t of ["Details_Projet","Fichier"]) { base[t].filter(x => x.Id_Projet === id).forEach(x => retirer(x.CheminFichier)); base[t] = base[t].filter(x => x.Id_Projet !== id); }
  base.Projet_Info = base.Projet_Info.filter(x => x.Id !== id);
});
function enregistrerParam(t, id, v) {
  if (!v.Nom) return erreur("Le nom est obligatoire."), false;
  return transaction(base => {
    const lien = LISTES[t].lien?.[0];
    if (base[t].some(x => x.Id !== id && x.Nom.toLowerCase() === v.Nom.toLowerCase() && (t !== "Systemes" || x.Type === v.Type))) return "Ce nom existe déjà.";
    let x = base[t].find(y => y.Id === id);
    if (id && !x) return "Élément introuvable.";
    if (!x) { x = { Id: prochainId(base[t]) }; base[t].push(x); }
    else usages(base, t, x).forEach(([ligne, col]) => ligne[col] = v.Nom); // renommage répercuté
    x.Nom = v.Nom;
    if (lien) x[lien] = v[lien] ?? "";
  });
}
const supprimerParam = (t, id) => confirm("Supprimer cet élément de la liste ?") && transaction(base => {
  const x = base[t].find(y => y.Id === id); if (!x) return "Élément introuvable.";
  if (usages(base, t, x).length) return "Impossible : cet élément est utilisé. Vous pouvez le renommer.";
  base[t] = base[t].filter(y => y.Id !== id);
});

/* ============ ÉVÉNEMENTS ============ */
const ACTIONS = {
  categorie: v => { categorie = v; filtre.resp = "all"; dessiner(); },
  trier: v => { tri = { cle: v, sens: tri.cle === v ? -tri.sens : 1 }; tableau(); },
  fermer: v => fermer(+v),
  projet: (v, id) => formProjet(id),
  fichiers: (v, id) => modaleFichiers(id),
  phases: (v, id) => modalePhases(id),
  phase: (v, id) => formPhase(+v, id),
  supprimerProjet: (v, id) => supprimerProjet(id),
  supprimerFichier: async (v, id) => { if (await supprimerFichier(id)) modaleFichiers(+v); },
  supprimerPhase: async (v, id) => { if (await supprimerPhase(+v, id)) modalePhases(+v); },
  module: v => { moduleActif = v; dessiner(); },
  param: (v, id) => formParam(v, id),
  supprimerParam: (v, id) => supprimerParam(v, id),
  exporter, baseExcel: () => telecharger(classeur(BASE), "database_projets.xlsx"),
  importer: () => $("#importFichier").click(),
  actualiser: async () => { if (await acces()) actualiser(); }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (b) ACTIONS[b.dataset.act](b.dataset.v, b.dataset.id ? +b.dataset.id : undefined);
});
document.addEventListener("keydown", e => { if (e.key === "Escape") $("#modales").lastElementChild?.remove(); });
$("#searchInput").oninput = e => { filtre.recherche = e.target.value; tableau(); };
$("#statusFilter").onchange = e => { filtre.etat = e.target.value; tableau(); };
$("#serviceFilter").onchange = e => { filtre.service = e.target.value; tableau(); };
$("#respFilter").onchange = e => { filtre.resp = e.target.value; tableau(); };
$("#societeFilter").onchange = e => { societe = e.target.value; dessiner(); };
$("#importFichier").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  let lu; try { lu = lire(await f.arrayBuffer()); } catch (err) { return alert("Import impossible : " + err.message); }
  if (confirm("Remplacer TOUTES les données par le contenu de " + f.name + " ?")) transaction(base => { Object.assign(base, lu); });
};
window.onfocus = () => { if (!$(".modal-overlay")) actualiser(); };
setInterval(() => { if (!$(".modal-overlay") && !document.hidden && !occupe) actualiser(); }, 30000);
dessiner();
(async () => { try { DOSSIER = await idb("readonly", s => s.get("dossier")) || null; } catch (e) {} actualiser(); })();
