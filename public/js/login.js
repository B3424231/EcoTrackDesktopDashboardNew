/**
 * @typedef {Object} LoginData
 * @property {string} username
 * @property {string} password
 * @property {boolean} remember
 */

document.addEventListener('DOMContentLoaded', () => {
    /** @type {HTMLFormElement | null} */
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const showRegisterBtn = document.getElementById('show-register-btn');
    const showLoginBtn = document.getElementById('show-login-btn');

    // Toggle forms
    if (showRegisterBtn && showLoginBtn && loginForm && registerForm) {
        showRegisterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            loginForm.style.display = 'none';
            registerForm.style.display = 'block';
        });

        showLoginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            registerForm.style.display = 'none';
            loginForm.style.display = 'block';
        });
    }

    // Password Toggle Logic
    document.querySelectorAll('.password-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const input = btn.parentElement.querySelector('input');
            if (input.type === 'password') {
                input.type = 'text';
                btn.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;
            } else {
                input.type = 'password';
                btn.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
            }
        });
    });

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            /** @type {HTMLInputElement} */
            const usernameInput = document.getElementById('username');
            /** @type {HTMLInputElement} */
            const passwordInput = document.getElementById('password');
            /** @type {HTMLInputElement} */
            const rememberInput = document.querySelector('input[name="remember"]');

            const loginBtn = loginForm.querySelector('.submit-btn');

            /** @type {LoginData} */
            const loginData = {
                username: usernameInput.value,
                password: passwordInput.value,
                remember: rememberInput ? rememberInput.checked : false
            };

            // Loading state
            if (loginBtn) {
                loginBtn.textContent = "Logging in...";
                loginBtn.disabled = true;
            }

            if (typeof window.showPageLoader === 'function') {
                window.showPageLoader('spinner');
            }

            try {
                // Initialize PocketBase
                const pb = new PocketBase('http://127.0.0.1:8090');

                // Attempt to authenticate
                const authData = await pb.collection('administrators').authWithPassword(
                    loginData.username,
                    loginData.password
                );

                console.log('Login successful with data:', authData);
                
                // Redirect user on success to dashboard
                window.location.href = 'analytics.html';
                
            } catch (error) {
                console.error('Login failed:', error);
                alert('Invalid username or password. Please try again.');
                if (typeof window.hidePageLoader === 'function') {
                    window.hidePageLoader();
                }
            } finally {
                // Reset loading state
                if (loginBtn) {
                    loginBtn.textContent = "Login";
                    loginBtn.disabled = false;
                }
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const usernameInput = document.getElementById('reg-username');
            const emailInput = document.getElementById('reg-email');
            const passwordInput = document.getElementById('reg-password');
            const passwordConfirmInput = document.getElementById('reg-password-confirm');
            const registerBtn = registerForm.querySelector('.submit-btn');

            if (passwordInput.value !== passwordConfirmInput.value) {
                alert('Passwords do not match!');
                return;
            }

            if (registerBtn) {
                registerBtn.textContent = "Registering...";
                registerBtn.disabled = true;
            }

            try {
                const pb = new PocketBase('http://127.0.0.1:8090');
                
                await pb.collection('administrators').create({
                    username: usernameInput.value,
                    email: emailInput.value,
                    password: passwordInput.value,
                    passwordConfirm: passwordConfirmInput.value,
                    role: 'admin',
                    is_active: true
                });

                // Auto-login after successful registration
                await pb.collection('administrators').authWithPassword(
                    usernameInput.value,
                    passwordInput.value
                );

                if (typeof window.showPageLoader === 'function') {
                    window.showPageLoader('spinner');
                }
                
                // Redirect user to dashboard
                window.location.href = 'analytics.html';
                
            } catch (error) {
                console.error('Registration failed:', error);
                alert('Registration failed: ' + (error.data?.message || error.message || 'Unknown error'));
            } finally {
                if (registerBtn) {
                    registerBtn.textContent = "Register";
                    registerBtn.disabled = false;
                }
            }
        });
    }
});
