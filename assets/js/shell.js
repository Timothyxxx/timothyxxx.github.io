/* The prompt also takes a few commands. Anything it doesn't know goes to the agent. */
(function () {
  const { $, $$, papers } = Site, A = Site.agent, out = (t, c) => A.line(t, c);
  const doc = p => `${p.title}\n${p.authors.replace(/\*/g, '')}\n${p.venue}\n${p.tldr}`;
  const find = s => { const k = s.toLowerCase().replace(/^papers\//, '').replace(/\.md$/, ''); return papers.find(p => p.id === k || (p.short || '').toLowerCase() === k) || papers.find(p => p.title.toLowerCase().includes(k)); };
  const lines = a => a.forEach(t => out(t, 'pre'));
  const C = {
    help: () => lines(['Say what you want in English or 中文, and the agent does it. Or use a command:', 'ls, cat <file>, git log, git blame, vim, make test, install brain, replay, history, whoami, clear', 'There are more. ls -a is a good place to look.']),
    ls: a => out('README.md  papers/  tests/  examples/  ' + (/a/.test(a) ? '.secrets  .night  .gravity' : ''), 'pre'),
    cat: a => {
      if (!a) return out('cat: which file?'); if (/secret/.test(a)) return lines(['1. One full stop on this page is the sun.', '2. The last line is water. Touch it.', '3. In Code, anything in angle brackets is alive, and can be deleted.', '4. The boxes under Tests cannot be ticked by hand.', '5. Agents who read the tree find a menu that you cannot see. Try Tab.', '6. rm -rf / does what it says.']);
      if (/readme/i.test(a)) return Site.views.show('code'); if (/night/.test(a)) return Site.setTheme('dark'); if (/gravity/.test(a)) return Site.gravity.start();
      const p = find(a); p ? lines(doc(p).split('\n')) : out(`cat: ${a}: no such file`);
    },
    git: a => {
      if (/^log/.test(a)) return $$('.cl li').forEach(li => out(li.textContent.replace(/\s+/g, ' '), 'pre')); if (/^blame/.test(a)) return Site.views.show('blame');
      if (/^(checkout|restore|reset|stash)/.test(a)) { if (Site.gravity.on) return Site.gravity.stop(); location.hash = ''; return location.reload(); }
      if (/^(diff|status)/.test(a)) return out(Site.source.edits ? 'modified: README.md, by you' : 'Nothing to commit, working tree clean'); if (/^push/.test(a)) return out('Permission denied. Email him instead, he reads it.'); if (/^clone/.test(a)) return out('There is only one of him.'); out('git log, git blame, git status, git checkout .');
    },
    vim: () => { Site.views.show('code'); out('To leave, press Preview. It is easier than the original.'); },
    make: () => $('#watch-all').click(),
    install: () => $('#brain').click(),
    replay: () => $('#replay').click(), history: () => out($('#steps').textContent + ', the last one ' + $('#act').textContent, 'pre'),
    whoami: () => out($('#bd-visits').hidden ? 'Someone who types whoami into a homepage.' : `Visitor ${$('#bd-visits b').textContent}. Someone who types whoami into a homepage.`),
    clear: () => { $('#log').replaceChildren(); }, pwd: () => out('/home/tianbao/README.md', 'pre'), date: () => out(`${$$('time').map(t => t.textContent + ' ' + ({ Asia: 'Hong Kong', Europe: 'London' }[t.dataset.tz.split('/')[0]] || 'San Francisco')).join(', ')}`, 'pre'),
    sudo: a => /sandwich/.test(a) ? out('Okay.') : out('You are not in the sudoers file. Nobody is. It is a homepage.'),
    rm: a => { if (/-\w*r/.test(a)) { out('Removing everything. Mind your head.'); setTimeout(Site.gravity.start, 700); } else out('rm: it is a homepage. Be brave, use -rf.'); },
    gravity: () => Site.gravity.start(), man: () => $('#doc .lead').scrollIntoView({ block: 'center' }), echo: a => out(a.replace(/^(["'])(.*)\1$/, '$2'), 'pre'),
    exit: () => out('There is no exit. There is a tab bar.'), uname: () => out('README 2.0, Ubuntu Sans', 'pre'), ping: a => out(/hku|hong/i.test(a) ? `Reply from Hong Kong, where it is ${$('time').textContent}.` : 'Reply from a purple arrow with company. Time: soon.'),
    cd: () => out('You are already home.'), curl: () => out('llms.txt is at /llms.txt, if you are the kind of reader who prefers it.')
  };
  const ALIAS = { vi: 'vim', nano: 'vim', emacs: 'vim', code: 'vim', edit: 'vim', less: 'cat', more: 'cat', open: 'cat', cls: 'clear', pytest: 'make', logout: 'exit', quit: 'exit', ':q': 'exit', ':q!': 'exit', ':wq': 'exit', dir: 'ls', ll: 'ls' };
  Site.shell = q => {
    let [, w, a] = q.trim().match(/^(\S+)\s*([\s\S]*)$/) || []; if (!w) return false; w = ALIAS[w] || w;
    if (/^(npm|pip|pip3|uv|brew|apt|conda|yarn|pnpm)$/.test(w)) w = /test/.test(a) ? 'make' : 'install'; if (w === 'install' && a && !/brain|install|model|add|i /.test(a)) return false;
    if (!Object.hasOwn(C, w) || (/^(open|make|install|cat|man|date|find|more|edit|code)$/.test(q.trim().split(' ')[0]) && /\b(it|the|his|him|he|this|page|me)\b/i.test(a) && !/readme/i.test(a))) return false;
    A.chips(); out(q, 'you'); Site.logAction(`os.system("${q.slice(0, 40)}")`); C[w](a.trim()); const l = $('#log'); l.scrollTop = l.scrollHeight; return true;
  };
})();
