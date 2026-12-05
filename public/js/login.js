document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const errorMessage = document.getElementById('errorMessage');

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (response.ok) {
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));

      if (data.user.isAdmin) {
        window.location.href = '/admin.html';
      } else {
        window.location.href = '/dashboard.html';
      }
    } else {
      errorMessage.textContent = data.error;
    }
  } catch (error) {
    errorMessage.textContent = 'Error de conexión';
  }
});