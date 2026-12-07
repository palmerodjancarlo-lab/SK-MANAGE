import { render, screen } from '@testing-library/react';
import { Stamp } from './stamp';

describe('Stamp', () => {
  it('renders its words, which carry the status', () => {
    render(<Stamp tone="danger">Returned</Stamp>);
    const stamp = screen.getByText('Returned');
    expect(stamp).toBeInTheDocument();
    expect(stamp.className).toContain('uppercase');
    expect(stamp.className).toContain('text-danger');
  });

  it('defaults to the neutral tone', () => {
    render(<Stamp>Draft</Stamp>);
    expect(screen.getByText('Draft').className).toContain('text-ink-muted');
  });
});
