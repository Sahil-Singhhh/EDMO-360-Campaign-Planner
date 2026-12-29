import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import LoginPage from '../pages/LoginPage';
import AccessDeniedPage from '../pages/AccessDeniedPage';
import { ToastProvider } from '../context/ToastContext';
import * as AuthContextModule from '../context/AuthContext';

describe('EDMO 360 Frontend Interactions', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders login branding, validates empty fields, and toggles password visibility', async () => {
    const mockLogin = vi.fn();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      loading: false,
      isAuthenticated: false,
      isMarketing: false,
      isAdvisor: false,
      login: mockLogin,
      logout: vi.fn(),
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/login']}>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    );

    expect(screen.getAllByText('EDMO 360').length).toBeGreaterThan(0);
    expect(screen.getByText(/marketing@connected.example.edu/i)).toBeInTheDocument();

    // Submit empty form to trigger validation
    await user.click(screen.getByRole('button', { name: /sign in to edmo 360/i }));
    await waitFor(() => {
      expect(screen.getByText(/email address is required/i)).toBeInTheDocument();
    });
    expect(mockLogin).not.toHaveBeenCalled();

    // Click demo email button & toggle password visibility
    await user.click(screen.getByText(/marketing role/i));
    expect(screen.getByLabelText(/university email/i)).toHaveValue('marketing@connected.example.edu');

    const pwInput = screen.getByLabelText(/^password$/i);
    expect(pwInput).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(pwInput).toHaveAttribute('type', 'text');
  });

  it('displays explicit HTTP 403 restricted access screen for Admissions Advisor', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { name: 'Jordan Rivera', email: 'advisor@connected.example.edu', role: 'ADMISSIONS_ADVISOR' },
      loading: false,
      isAuthenticated: true,
      isMarketing: false,
      isAdvisor: true,
      login: vi.fn(),
      logout: vi.fn(),
    });

    render(
      <MemoryRouter>
        <AccessDeniedPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/HTTP 403/i)).toBeInTheDocument();
    expect(screen.getByText(/Access Restricted/i)).toBeInTheDocument();
    expect(screen.getByText(/advisor@connected.example.edu/i)).toBeInTheDocument();
  });
});
