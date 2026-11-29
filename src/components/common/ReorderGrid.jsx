import React from 'react';

export class ReorderGrid extends React.Component {
  grid = React.createRef();

  getSnapshotBeforeUpdate(previous) {
    const cards = this.props.children;
    if ((cards.length === previous.children.length && cards.every((card, index) => card.key === previous.children[index].key)) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;

    // Measure before React moves the keyed cards, including any slide still in progress.
    return new Map(Array.from(this.grid.current.children, (card) => [card, card.getBoundingClientRect()]));
  }

  componentDidUpdate(_previous, _state, before) {
    if (!before) return;
    for (const card of this.grid.current.children) {
      card.getAnimations?.().find((animation) => animation.id === 'card-reorder')?.cancel();
    }
    for (const card of this.grid.current.children) {
      const from = before.get(card);
      if (!from || !card.animate) continue;
      const to = card.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      card.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
        id: 'card-reorder', duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)'
      });
    }
  }

  render() {
    return <div ref={this.grid} className={this.props.className}>{this.props.children}</div>;
  }
}
