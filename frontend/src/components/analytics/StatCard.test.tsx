import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Wallet } from 'lucide-react';
import { StatCard } from './StatCard';

describe('<StatCard />', () => {
  it('renders the label and value', () => {
    render(<StatCard label="Income" value="$1,000.00" icon={Wallet} />);
    expect(screen.getByText('Income')).toBeInTheDocument();
    expect(screen.getByText('$1,000.00')).toBeInTheDocument();
  });

  it('renders the optional subtle line when provided', () => {
    render(<StatCard label="Income" value="$0" icon={Wallet} subtle="3 entries" />);
    expect(screen.getByText('3 entries')).toBeInTheDocument();
  });
});
