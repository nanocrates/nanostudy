<script lang="ts">
    let { data } = $props();

    import { Course } from "#lib/types/curriculum";
    import { addUserCourse } from "#lib/api/auth.remote.ts";
    import TestWorkspace from "#lib/components/test/TestWorkspace.svelte";
    import CourseCard from "#lib/components/curriculum/CourseCard.svelte";
    
    const allCourses = await Course.all();

    const reviewQuestionIds = $derived(data.reviewSchedule.questions.map((q) => q.questionId));

    async function addCourse(courseId: string) {
        const courseSelector = document.getElementById("course-selector");
        if (!courseSelector) {
            console.log("ERROR: #course-selector html element is missing!")
            return;
        }
        if (!(courseSelector instanceof HTMLSelectElement)) {
            console.log("ERROR: #course-selector is not an HTMLSelectElement!")
            return;
        }
        courseSelector.value = "";
        await addUserCourse({ courseId });
    }
</script>

<h2>Hello, {data.user.username}!</h2>

Welcome to your Nanostudy dashboard. Here, you can review your progress, continue lessons, and revisit questions that need more practice.

<br/>

<h3>Review forgotten topics</h3>

{#if reviewQuestionIds.length === 0}
    <p class="no-review">You have no questions to review at this time. Check back later!</p>
{:else}
    <TestWorkspace questionIds={reviewQuestionIds} />
{/if}

<h3>Your courses</h3>

{#each await data.user.courses() as course}
<CourseCard {course} />
{/each}

<select id="course-selector">
    <option value="" selected>Add a course</option>
    {#each allCourses as course}
        <option value={course.id} onclick={() => addCourse(course.id)}>{course.title}</option>
    {/each}
</select>

