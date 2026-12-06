package it.protoforge.production.application;
import it.protoforge.production.domain.WorkOrder;
import it.protoforge.production.domain.Materials.Demand;
public interface DemandRecipes { Demand capture(WorkOrder order); }
