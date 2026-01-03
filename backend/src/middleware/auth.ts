import { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import path from 'path';

// Load environment variables directly in middleware to ensure we have the latest values
const envPath = path.resolve(__dirname, '../../.env');
config({ path: envPath });

// Get Supabase configuration
const getSupabaseClient = () => {
  let supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
  supabaseUrl = supabaseUrl.replace(/\/+$/, ''); // Remove all trailing slashes
  const supabaseServiceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  
  console.log('🔍 getSupabaseClient called:');
  console.log('   SUPABASE_URL:', process.env.SUPABASE_URL || 'not set');
  console.log('   NEXT_PUBLIC_SUPABASE_URL:', process.env.NEXT_PUBLIC_SUPABASE_URL || 'not set');
  console.log('   Using URL:', supabaseUrl || 'EMPTY');
  console.log('   SUPABASE_SERVICE_ROLE_KEY:', supabaseServiceKey ? 'set (length: ' + supabaseServiceKey.length + ')' : 'not set');
  
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error(`Supabase configuration missing - URL: ${supabaseUrl ? 'set' : 'missing'}, Key: ${supabaseServiceKey ? 'set' : 'missing'}`);
  }
  
  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
};

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
        profile?: any;
      };
    }
  }
}

/**
 * Authenticate user by JWT token only (doesn't require profile to exist)
 * Use this for endpoints that create profiles (like bootstrap)
 */
export const authenticateToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'No token provided' });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Get Supabase client with current environment variables
    let supabaseClient;
    try {
      supabaseClient = getSupabaseClient();
    } catch (configError: any) {
      console.error('❌ Cannot authenticate: Supabase not configured:', configError.message);
      console.error('   Error stack:', configError.stack);
      res.status(500).json({ 
        success: false,
        error: { 
          message: 'Server configuration error',
          details: configError.message 
        } 
      });
      return;
    }

    // Verify the JWT token with Supabase
    let user, error;
    try {
      const result = await supabaseClient.auth.getUser(token);
      user = result.data.user;
      error = result.error;
    } catch (authError: any) {
      console.error('❌ Error calling Supabase auth.getUser:', authError);
      console.error('   Error message:', authError.message);
      console.error('   Error stack:', authError.stack);
      res.status(500).json({ 
        success: false,
        error: { 
          message: 'Authentication service error',
          details: authError.message 
        } 
      });
      return;
    }

    if (error || !user) {
      console.error('Token verification failed:', error?.message || 'Unknown error');
      res.status(401).json({ 
        success: false,
        error: { 
          message: 'Invalid token',
          details: error?.message 
        } 
      });
      return;
    }

    // Attach basic user info to request (without profile)
    req.user = {
      id: user.id,
      email: user.email || '',
      role: 'Viewer', // Default role until profile is loaded
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
    return;
  }
};

/**
 * Authenticate user and require profile to exist
 * Use this for endpoints that need profile data
 */
export const authenticateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ 
        success: false,
        error: { message: 'No token provided' } 
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Get Supabase client with current environment variables
    let supabaseClient;
    try {
      supabaseClient = getSupabaseClient();
    } catch (configError: any) {
      console.error('❌ Cannot authenticate: Supabase not configured:', configError.message);
      console.error('   Error stack:', configError.stack);
      res.status(500).json({ 
        success: false,
        error: { 
          message: 'Server configuration error',
          details: configError.message 
        } 
      });
      return;
    }

    // Verify the JWT token with Supabase
    let user, error;
    try {
      const result = await supabaseClient.auth.getUser(token);
      user = result.data.user;
      error = result.error;
    } catch (authError: any) {
      console.error('❌ Error calling Supabase auth.getUser:', authError);
      console.error('   Error message:', authError.message);
      console.error('   Error stack:', authError.stack);
      res.status(500).json({ 
        success: false,
        error: { 
          message: 'Authentication service error',
          details: authError.message 
        } 
      });
      return;
    }

    if (error || !user) {
      console.error('Token verification failed:', error?.message || 'Unknown error');
      res.status(401).json({ 
        success: false,
        error: { 
          message: 'Invalid token',
          details: error?.message 
        } 
      });
      return;
    }

    // Get user profile from database with organization info
    let profile, profileError;
    try {
      const result = await supabaseClient
        .from('profiles')
        .select(`
          *,
          organization:organizations(id, name, code, is_active)
        `)
        .eq('id', user.id)
        .single();
      profile = result.data;
      profileError = result.error;
    } catch (dbError: any) {
      console.error('❌ Error fetching profile from database:', dbError);
      console.error('   Error message:', dbError.message);
      console.error('   Error stack:', dbError.stack);
      res.status(500).json({ 
        success: false,
        error: { 
          message: 'Database error',
          details: dbError.message 
        } 
      });
      return;
    }

    if (profileError || !profile) {
      res.status(401).json({ 
        success: false,
        error: { 
          message: 'User profile not found',
          details: profileError?.message 
        } 
      });
      return;
    }

    // Check if organization is inactive and user is not Administrator or Super Administrator
    if (profile.organization && !profile.organization.is_active) {
      const userRole = profile.role;
      if (userRole !== 'Administrator' && userRole !== 'Super Administrator') {
        res.status(403).json({ 
          success: false,
          error: { 
            message: 'Cannot access inactive organization. Only Administrators and Super Administrators can access inactive organizations.',
          } 
        });
        return;
      }
    }

    // Attach user info to request
    req.user = {
      id: profile.id,
      email: user.email || '',
      role: profile.role,
      profile,
    };

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
    return;
  }
};

// Role-based middleware
export const requireRole = (requiredRole: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (req.user.role !== requiredRole && req.user.role !== 'Administrator') {
      res.status(403).json({ error: `Role ${requiredRole} required` });
      return;
    }

    next();
  };
};

// Middleware to require any of multiple roles
export const requireAnyRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    // Super administrators have access to everything
    if (req.user.role === 'Super Administrator') {
      next();
      return;
    }

    if (!roles.includes(req.user.role) && req.user.role !== 'Administrator') {
      res.status(403).json({ error: `One of these roles required: ${roles.join(', ')}` });
      return;
    }

    next();
  };
};

// Alias for requireAnyRole - more intuitive name for authorization
export const authorizeRoles = requireAnyRole;

/**
 * Middleware to block CRUD operations in inactive organizations
 * Only Super Administrators can create/edit/delete in inactive organizations
 */
export const blockInactiveOrganizationCRUD = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user || !req.user.profile) {
      res.status(401).json({ 
        success: false,
        error: { message: 'Authentication required' } 
      });
      return;
    }

    const userRole = req.user.role;
    const organization = req.user.profile.organization;

    // Check if organization is inactive
    if (organization && !organization.is_active) {
      // Only Super Administrators can perform CRUD operations in inactive organizations
      if (userRole !== 'Super Administrator') {
        res.status(403).json({ 
          success: false,
          error: { 
            message: 'Cannot modify records in inactive organization. Only Super Administrators can create, edit, or delete records in inactive organizations.',
          } 
        });
        return;
      }
    }

    next();
  } catch (error) {
    console.error('Error checking organization status:', error);
    res.status(500).json({ 
      success: false,
      error: { message: 'Failed to verify organization status' } 
    });
    return;
  }
};

