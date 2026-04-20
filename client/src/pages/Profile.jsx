import { useAuth } from '../hooks/useAuth.js';

export default function Profile() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center px-4">
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-8 w-full max-w-sm space-y-4">
        <div className="flex items-center gap-4">
          {user.avatar ? (
            <img src={user.avatar} alt={user.username} className="w-14 h-14 rounded-full" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-indigo-700 flex items-center justify-center text-xl font-bold">
              {user.username[0].toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-semibold text-lg">{user.username}</p>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${user.role === 'admin' ? 'bg-indigo-700 text-indigo-200' : 'bg-gray-700 text-gray-300'}`}>
              {user.role}
            </span>
          </div>
        </div>

        <div className="space-y-2 text-sm text-gray-400">
          <div className="flex justify-between">
            <span>Email</span>
            <span className="text-gray-200">{user.email}</span>
          </div>
          <div className="flex justify-between">
            <span>Member since</span>
            <span className="text-gray-200">{new Date(user.createdAt).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
