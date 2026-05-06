import * as Vidstack from '@vidstack/react';

console.log('Exports from @vidstack/react:');
console.log(Object.keys(Vidstack).filter(k => k.includes('Provider') || k.includes('Poster') || k.includes('Layout')));
