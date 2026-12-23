// The text under the muzzle (infoFor() in js/command.js) as one line, for the tests that compare it.
module.exports = i => {
  if (i.shot) return [i.word, i.dir, i.note].filter(Boolean).join(', ');
  return i.say ? i.say.join(' ') : i.name ? `${i.num} ${i.name}${i.small ? ', ' + i.small : ''}` : ('count' in i ? i.count + ' ' : '') + i.label + (i.small ? ', ' + i.small : '');
};
