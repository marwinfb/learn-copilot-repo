import { Text, Strong, Code } from '../catalyst/js/text'

export default function Example() {
  return (
    <div className="p-8 max-w-md space-y-4">
      <Text>Default body text. The quick brown fox jumps over the lazy dog.</Text>
      <Text><Strong>Strong text</Strong> for emphasis within a sentence.</Text>
      <Text>Use <Code>Code</Code> for inline code snippets like <Code>npm install</Code>.</Text>
    </div>
  )
}
