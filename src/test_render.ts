import * as MarkdownIt from 'markdown-it';
import * as assert from 'assert';

const md = new MarkdownIt();
const input = '# Hello World\n\nThis is a **test**.';
const output = md.render(input);

console.log('Input:', JSON.stringify(input));
console.log('Output:', JSON.stringify(output));

try {
    assert.match(output, /<h1>Hello World<\/h1>/);
    assert.match(output, /<p>This is a <strong>test<\/strong>\.<\/p>/);
    console.log('Verification PASSED: Markdown renders correctly.');
} catch (e) {
    console.error('Verification FAILED:', e);
    process.exit(1);
}
