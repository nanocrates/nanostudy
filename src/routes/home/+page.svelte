<script lang="ts">
    let { data } = $props();
</script>

Hello, {data.user.username}!
<br/> 
Your password hash is {data.user.passwordHash}
