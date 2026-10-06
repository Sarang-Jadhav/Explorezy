// Example starter JavaScript for disabling form submissions if there are invalid fields
(() => {
  'use strict'

  // Fetch all the forms we want to apply custom Bootstrap validation styles to
  const forms = document.querySelectorAll('.needs-validation')

  // Loop over them and handle submission
  Array.from(forms).forEach(form => {
    form.addEventListener('submit', async event => {
      if (!form.checkValidity()) {
        event.preventDefault()
        event.stopPropagation()
        form.classList.add('was-validated')
        return
      }

      form.classList.add('was-validated')

      // For multipart forms, attach CSRF token via X-CSRF-Token header
      // so token is validated before Multer/Cloudinary without exposing it in the URL
      if (form.getAttribute('enctype') === 'multipart/form-data') {
        event.preventDefault()

        const submitBtn = form.querySelector('button[type="submit"], .add-btn, .edit-btn')
        if (submitBtn) {
          submitBtn.disabled = true
        }

        const metaToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content')
        const hiddenToken = form.querySelector('input[name="_csrf"]')?.value
        const csrfToken = metaToken || hiddenToken || ''

        try {
          const action = form.getAttribute('action') || window.location.href
          const method = (form.getAttribute('method') || 'POST').toUpperCase()
          const formData = new FormData(form)

          const response = await fetch(action, {
            method: method,
            headers: {
              'X-CSRF-Token': csrfToken
            },
            body: formData
          })

          if (response.redirected) {
            window.location.href = response.url
          } else if (response.ok) {
            const html = await response.text()
            document.open()
            document.write(html)
            document.close()
          } else {
            const errorHtml = await response.text()
            document.open()
            document.write(errorHtml)
            document.close()
          }
        } catch (err) {
          console.error('Submission failed:', err)
          if (submitBtn) {
            submitBtn.disabled = false
          }
          alert('Submission failed. Please check your connection and try again.')
        }
      }
    }, false)
  })
})()
