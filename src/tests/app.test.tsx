import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { App } from '@/App';

describe('ITL XML Studio UI Smoke Test', () => {
  it('renders splash screen with required attribution credits and dismisses into workspace', () => {
    render(<App />);
    expect(screen.getByText('ITL XML STUDIO')).toBeInTheDocument();
    expect(screen.getByText('Jaspal Singh')).toBeInTheDocument();
    expect(screen.getByText(/Employee Code:\s*25971/)).toBeInTheDocument();
    expect(screen.getByText(/Department:\s*International Business/)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Continue →'));
    expect(screen.getByText('Recent Publications')).toBeInTheDocument();
    expect(screen.getByText("Solis 5015 E Operator's Manual")).toBeInTheDocument();
  });
});
