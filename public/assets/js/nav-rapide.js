/* Lu dès le début de chaque page (script classique, pas un module) : remet tout de suite la barre de menu
   de la page précédente, en attendant la vraie, qui demande au serveur qui est connecté.
   La page ne « saute » plus quand le menu arrive, et le fondu entre pages garde le menu immobile. */
(function(){
  try{
    var p = new URLSearchParams(location.search);
    var coquille = window.top === window && !/^\/auth/.test(location.pathname) && !p.has("seul");
    if(coquille || /^\/connexion/.test(location.pathname) || !localStorage.getItem("grimoiresJeton")) return;
    var html = sessionStorage.getItem("grimoiresNav");
    if(!html || !document.body || document.querySelector(".nav")) return;
    var t = document.createElement("template"); t.innerHTML = html;
    var nav = t.content.firstElementChild;
    if(!nav) return;
    nav.classList.add("provisoire"); nav.classList.remove("ouvert", "defile");
    nav.querySelectorAll(".liens a").forEach(function(a){ a.classList.toggle("actif", new URL(a.getAttribute("href"), location.href).pathname === location.pathname); });
    var m = nav.querySelector(".menu-compte"); if(m) m.classList.remove("ouvert");
    document.body.prepend(nav);
    setTimeout(function(){ if(nav.isConnected) nav.remove(); }, 8000);   /* page sans menu : on ne le laisse pas traîner */
  }catch(e){}
})();
