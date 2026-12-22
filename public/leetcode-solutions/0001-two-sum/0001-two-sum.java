import java.util.HashMap;
import java.util.Map;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = HashMap.newHashMap(nums.length);
        for (int i = 0; i < nums.length; i++) {
            int x = nums[i];
            final Integer j = seen.get(target - x);
            if (j != null) {
                return new int[]{i, j};
            }
            seen.put(x, i);
        }
        return new int[]{};
    }
}
