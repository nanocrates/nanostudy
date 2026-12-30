<script lang="ts">
    import { createLoginSession } from "#lib/api/auth.remote";
</script>

{#if createLoginSession.result?.success === false}
    <span class="banner bg-red">Username or password was incorrect.</span>
{/if}

<h2>Log in or create an account</h2>
<p>With a completely free account, you'll see in-depth statistics on what you need to practise, and can take advantage of scheduled topics - recapped just before you forget them.</p>

<form {...createLoginSession}>
    <!-- svelte-ignore a11y_autofocus -->
    <input
        {...createLoginSession.fields.username.as("text")}
        autocomplete="username"
        autofocus
        placeholder="Username..."
    />
    <input
        {...createLoginSession.fields.password.as("password")}
        autocomplete="current-password"
        placeholder="Password..."
    />
    <button type="submit" disabled={!!createLoginSession.pending}>
        {createLoginSession.pending ? "Signing in..." : "Log in or sign up"}
    </button>
</form>

