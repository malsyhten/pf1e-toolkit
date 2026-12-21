/**
 * In Live Preview a click that reaches the editor moves the cursor into a rendered code block (or
 * the callout around it), which swaps the block for its raw source until you click away. Call this
 * on a block's root element to keep clicks inside it. The editor's own "edit block" button sits
 * outside the root, so the source is still reachable.
 */
export function keepClicksInBlock(el: HTMLElement): void {
	for (const type of ["mousedown", "click"] as const) {
		el.addEventListener(type, (e) => e.stopPropagation());
	}
}
