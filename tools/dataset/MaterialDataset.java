package it.protoforge.build;

import java.nio.file.*;
import java.util.List;
import tools.jackson.databind.json.JsonMapper;

/** Package each service's fixture from the single acceptance dataset, without a second edited copy. */
public class MaterialDataset {
    public static void main(String[] args) throws Exception {
        var mapper=JsonMapper.builder().build();
        var source=mapper.readTree(Files.readString(Path.of(args[0])));
        var result=mapper.createObjectNode();
        for(String field:args[2].equals("production")?List.of("recipeBindings","recipes"):List.of("initialStock"))
            result.set(field,source.required(field));
        var target=Path.of(args[1]);Files.createDirectories(target.getParent());
        Files.writeString(target,mapper.writerWithDefaultPrettyPrinter().writeValueAsString(result)+"\n");
    }
}
