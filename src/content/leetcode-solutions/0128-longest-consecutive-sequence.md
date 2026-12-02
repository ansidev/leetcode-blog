---
title: "128. Longest Consecutive Sequence"
slug: "0128-longest-consecutive-sequence"
keywords:
- "longest"
- "consecutive"
- "sequence"
author: "ansidev"
pubDate: "2026-12-01T15:19:52+07:00"
difficulty: "Medium"
tags:
- "Array"
- "Hash Table"
- "Union Find"
---
## Problem

Given an unsorted array of integers `nums`, return the length of the longest consecutive elements sequence.

You must write an algorithm that runs in `O(n)` time.

**Example 1:**

```
Input: nums = [100,4,200,1,3,2]
Output: 4
Explanation: The longest consecutive elements sequence is [1, 2, 3, 4]. Therefore its length is 4.
```

**Example 2:**

```
Input: nums = [0,3,7,2,5,8,4,6,0,1]
Output: 9
```

**Example 3:**

```
Input: nums = [1,0,1,2]
Output: 3
```

**Constraints:**

- `0 <= nums.length <= 10^5`
- `-10^9 <= nums[i] <= 10^9`

## Analysis

1. The key requirement is an `O(n)` time algorithm, so sorting the array (`O(n log n)`) is not acceptable for the optimal solution.
2. A consecutive sequence is a run `x, x+1, x+2, ..., x+K-1`. Only the smallest number `x` of a run needs to be considered as a starting point: if `x-1` exists in the array, then `x` is not the beginning of a sequence, and its run will be discovered when we start from `x-1` (or an even smaller number).
3. Algorithm:
   - Put every number into a hash set so existence checks are `O(1)`.
   - For each number `n` in the set, if `n-1` is not in the set, then `n` starts a sequence. Count how far the run goes (`n+1`, `n+2`, ...) and keep the maximum length.
4. Each number can start at most one sequence, and the inner counting loop only visits numbers that belong to that sequence. Every number is therefore examined a constant number of times, giving `O(n)` time and `O(n)` space.

**Example walkthrough** with `nums = [100, 4, 200, 1, 3, 2]`:

| Number `n` | `n-1` in set? | Action | Run length |
|------------|---------------|--------|------------|
| 100 | No | Start from 100; 101 missing | 1 |
| 4 | Yes (3) | Skip | — |
| 200 | No | Start from 200; 201 missing | 1 |
| 1 | No | Start from 1; run 1, 2, 3, 4; 5 missing | 4 |
| 3 | Yes (2) | Skip | — |
| 2 | Yes (1) | Skip | — |

The maximum run length is 4.

**Edge cases:**
- Empty input → result is 0.
- Duplicates → the set deduplicates them, so they do not affect correctness or complexity.

## Approaches

### Approach 1

#### Approach

1. Build a hash set containing all numbers in `nums`.
2. Iterate over the set. For each number `n`:
   - If `n-1` is in the set, skip `n` — it is not the start of a sequence.
   - Otherwise, count upward (`n+1`, `n+2`, ...) while the numbers exist in the set, and update the longest length found.
3. Return the longest length.

#### Solutions

```go
func longestConsecutive(nums []int) int {
	numSet := make(map[int]bool, len(nums))
	for _, n := range nums {
		numSet[n] = true
	}

	longest := 0
	for n := range numSet {
		// Only start counting from the beginning of a sequence.
		if numSet[n-1] {
			continue
		}

		currentNum := n
		currentStreak := 1
		for numSet[currentNum+1] {
			currentNum++
			currentStreak++
		}

		if currentStreak > longest {
			longest = currentStreak
		}
	}

	return longest
}
```

#### Complexity

- **Time Complexity**: `O(n)`. Building the set takes `O(n)`. Each number starts at most one sequence, and the inner loop only walks through members of that sequence, so every number is examined a constant number of times.
- **Space Complexity**: `O(n)` for the hash set.

## References

- [128. Longest Consecutive Sequence — LeetCode](https://leetcode.com/problems/longest-consecutive-sequence/)
