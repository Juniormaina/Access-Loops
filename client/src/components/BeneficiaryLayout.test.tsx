/// <reference types="@testing-library/jest-dom/vitest" />
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import BeneficiaryLayout from './BeneficiaryLayout';
import { AuthProvider } from '../context/AuthContext';
import * as api from '../lib/api';

const mockUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  fullName: 'Test User',
  platformRole: 'USER' as const,
  status: 'ACTIVE' as const,
  activeOrganisationId: null,
  memberships: [],
  createdAt: new Date().toISOString(),
  deletedAt: null,
};

function renderWithAuth(ui: React.ReactElement) {
  return render(
    <BrowserRouter>
      <AuthProvider>
        {ui}
      </AuthProvider>
    </BrowserRouter>
  );
}

describe('BeneficiaryLayout', () => {
  beforeEach(() => {
    vi.spyOn(api, 'fetchMe').mockResolvedValue(mockUser);
    vi.spyOn(api, 'restoreSession').mockResolvedValue('mock-token');
    vi.spyOn(api, 'getAccessToken').mockReturnValue('mock-token');
  });

  it('renders navigation links', async () => {
    renderWithAuth(<BeneficiaryLayout><div>Content</div></BeneficiaryLayout>);
    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      expect(screen.getByText('Browse devices')).toBeInTheDocument();
      expect(screen.getByText('My requests')).toBeInTheDocument();
      expect(screen.getByText('My profile')).toBeInTheDocument();
    });
  });

  it('renders user info in sidebar', async () => {
    renderWithAuth(<BeneficiaryLayout><div>Content</div></BeneficiaryLayout>);
    await waitFor(() => {
      expect(screen.getByText('Test User')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });
  });

  it('renders logout button', async () => {
    renderWithAuth(<BeneficiaryLayout><div>Content</div></BeneficiaryLayout>);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /log out/i })).toBeInTheDocument();
    });
  });
});