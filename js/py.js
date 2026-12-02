/* Python Academy tab. The 100-lesson curriculum lives in content/py-lessons/*.json and is built into one page,
   py/academy.html, by `node tools/build-py.js`. That page runs in an iframe so it keeps its own layout and its own
   progress (localStorage key python-academy-v1, separate from the prep progress and not synced across devices).
   The iframe is created once, so switching tabs does not reset the lesson the learner is on. */
(() => {
  P.mods.py = { render(root){
    if(root.querySelector("iframe")) return;
    root.innerHTML = "";
    const f = document.createElement("iframe");
    f.className = "py-frame"; f.title = "Python Academy"; f.src = "py/academy.html"; f.loading = "lazy";
    root.appendChild(f);
  } };
})();
