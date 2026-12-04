// Bun's `import x from "./file.sh" with { type: "text" }` yields the file contents as a string.
declare module "*.sh" {
	const content: string;
	export default content;
}
